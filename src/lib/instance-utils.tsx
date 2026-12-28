import {ReactNode} from "react";
import {Instance, PluginData} from "@/types/InstancesResponse.ts";
import i18n from "@/localization/i18n";

// Version that instances must at least run to not be considered old
const MINIMUM_VERSION = [3, 3, 0];

/**
 * Splits a version string ("3.5.4", "2.2.1") into its numeric major/minor/patch components.
 * Components that are not numbers count as 0. Returns null when the version is missing or has no
 * parsable component at all.
 */
export const parseVersion = (version?: string | null): number[] | null => {
    if (!version) return null;

    const parts = version.split(".").map((part) => parseInt(part, 10));
    if (parts.every((part) => Number.isNaN(part))) return null;

    return parts.map((part) => (Number.isNaN(part) ? 0 : part));
};

/**
 * Compares a version string (major.minor.patch) numerically against {@link MINIMUM_VERSION}.
 */
export const isOldVersion = (version: string): boolean => {
    const parts = parseVersion(version) ?? [];

    for (let i = 0; i < MINIMUM_VERSION.length; i++) {
        const current = parts[i] ?? 0;
        if (current !== MINIMUM_VERSION[i]) return current < MINIMUM_VERSION[i];
    }

    return false;
};

/**
 * Orders two instances newest-first: by Etherpad version (numerically per major/minor/patch, missing
 * or unparseable versions last), then by most recent scan time (missing last), then by name
 * alphabetically. Pure and side-effect free so it can be reused wherever instances are listed.
 */
export const compareInstances = (a: Instance, b: Instance): number => {
    const versionA = parseVersion(a.scan?.version);
    const versionB = parseVersion(b.scan?.version);

    if (versionA === null || versionB === null) {
        // Instances without a usable version sink to the bottom of the list.
        if (versionA !== versionB) return versionA === null ? 1 : -1;
    } else {
        for (let i = 0; i < Math.max(versionA.length, versionB.length); i++) {
            // Descending: newer versions first.
            const difference = (versionB[i] ?? 0) - (versionA[i] ?? 0);
            if (difference !== 0) return difference;
        }
    }

    const scanTimeA = Date.parse(a.scan?.scan_time ?? "");
    const scanTimeB = Date.parse(b.scan?.scan_time ?? "");
    const hasScanTimeA = !Number.isNaN(scanTimeA);
    const hasScanTimeB = !Number.isNaN(scanTimeB);
    if (hasScanTimeA !== hasScanTimeB) return hasScanTimeA ? -1 : 1;
    if (hasScanTimeA && hasScanTimeB && scanTimeA !== scanTimeB) return scanTimeB - scanTimeA;

    return getName(a).localeCompare(getName(b), undefined, {sensitivity: "base"});
};

// An instance whose scan_time is older than this many days is considered stale
const STALE_SCAN_AFTER_DAYS = 14;

/**
 * Returns true if the given scan time is missing/unparseable or older than {@link STALE_SCAN_AFTER_DAYS} days.
 */
export const isScanStale = (scanTime: string): boolean => {
    const timestamp = Date.parse(scanTime);
    // Missing or unparseable scan times are treated as stale, we cannot tell when they happened.
    if (Number.isNaN(timestamp)) return true;

    return Date.now() - timestamp > STALE_SCAN_AFTER_DAYS * 24 * 60 * 60 * 1000;
};

/** Named character references we decode, everything else is left untouched. */
const NAMED_CHARACTER_REFERENCES: Record<string, string> = {
    amp: "&",
    apos: "'",
    copy: "©",
    deg: "°",
    gt: ">",
    hellip: "…",
    ldquo: "“",
    lsquo: "‘",
    lt: "<",
    mdash: "—",
    nbsp: " ",
    ndash: "–",
    quot: "\"",
    rdquo: "”",
    reg: "®",
    rsquo: "’",
    trade: "™",
};

/** Matches a single HTML character reference: `&amp;`, `&#39;` or `&#x27;`. */
const CHARACTER_REFERENCE = /&(#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/g;

/**
 * Decodes HTML character references (e.g. "&amp;", "&#39;", "&#x27;") in a plain-text string without
 * interpreting any markup: only references are replaced, so literal tags like "A <b> B" survive. The
 * result is plain text and must be rendered as such (never via dangerouslySetInnerHTML).
 */
export const decodeHtmlEntities = (text: string): string =>
    text.replace(CHARACTER_REFERENCE, (reference, entity: string) => {
        if (entity.startsWith("#")) {
            const isHexadecimal = entity[1] === "x" || entity[1] === "X";
            const codePoint = parseInt(isHexadecimal ? entity.slice(2) : entity.slice(1), isHexadecimal ? 16 : 10);
            try {
                return String.fromCodePoint(codePoint);
            } catch {
                // Not a valid Unicode code point, keep the reference as it is.
                return reference;
            }
        }

        return NAMED_CHARACTER_REFERENCES[entity.toLowerCase()] ?? reference;
    });

export const getName = (instance: Instance): string => {
    const domain = instance.name.replace(/^https?:\/\//i, "")

    if (instance.scan.title) {
        return decodeHtmlEntities(instance.scan.title) + ' [' + domain + ']';
    }

    return domain;
};


export type CertificateStatus = "valid" | "invalid" | "unknown" | "notApplicable";

/**
 * Certificate state of an instance: HTTP-only instances have no certificate ("notApplicable"),
 * otherwise the scanner's `certificate_valid` decides, with null/missing meaning "unknown".
 */
export const getCertificateStatus = (instance: Instance): CertificateStatus => {
    if (!/^https:\/\//i.test(instance.name)) return "notApplicable";

    const valid = instance.scan.certificate_valid;
    if (valid === true) return "valid";
    if (valid === false) return "invalid";

    return "unknown";
};

export const getDbFailures = (instance: Instance) => {
    return (instance.scan.db_reads_failed || 0) + (instance.scan.db_writes_failed || 0);
};

export const renderPluginInfo = (plugin: PluginData): ReactNode => {
    if (plugin.deleted) {
        return <span className="text-red-700">{i18n.t("scanner.plugin.deleted", {name: plugin.name})}</span>
    }

    if (plugin.old) {
        return <span className="text-red-700">{i18n.t("scanner.plugin.deprecated", {name: plugin.name})}</span>
    }

    if (plugin.old === null) {
        return <span className="text-yellow-700">{i18n.t("scanner.plugin.unknown", {name: plugin.name})}</span>
    }

    if (plugin.version === null) {
        return plugin.name;
    }

    if (plugin.update_available) {
        return (
            <span className="text-red-700">
                {i18n.t("scanner.plugin.updateAvailable", {name: plugin.name, version: plugin.version, latestVersion: plugin.latest_version})}
            </span>
        );
    }

    return `${plugin.name} (${plugin.version})`;
};

export const findInstanceByName = (instances: Instance[], rawName: string) => {
    return instances.find((instance) =>
        instance.name === rawName ||
        instance.name === `http://${rawName}` ||
        instance.name === `https://${rawName}`,
    );
};

