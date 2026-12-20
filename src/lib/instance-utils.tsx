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
    if (Number.isNaN(timestamp)) return false;

    return Date.now() - timestamp > STALE_SCAN_AFTER_DAYS * 24 * 60 * 60 * 1000;
};

/**
 * Decodes HTML entities (e.g. "&#39;") in a plain-text string without ever rendering HTML:
 * the string is parsed as text and only the resulting text content is returned.
 */
export const decodeHtmlEntities = (text: string): string => {
    const decoded = new DOMParser().parseFromString(text, "text/html").documentElement.textContent;
    return decoded === null ? text : decoded;
};

export const getName = (instance: Instance): string => {
    const domain = instance.name.replace(/^https?:\/\//i, "")

    if (instance.scan.title) {
        return decodeHtmlEntities(instance.scan.title) + ' [' + domain + ']';
    }

    return domain;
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

