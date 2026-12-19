import {ReactNode} from "react";
import {Instance, PluginData} from "@/types/InstancesResponse.ts";
import i18n from "@/localization/i18n";

// Version that instances must at least run to not be considered old
const MINIMUM_VERSION = [3, 3, 0];

/**
 * Compares a version string (major.minor.patch) numerically against {@link MINIMUM_VERSION}.
 */
export const isOldVersion = (version: string): boolean => {
    const parts = version.split(".").map((part) => parseInt(part, 10));

    for (let i = 0; i < MINIMUM_VERSION.length; i++) {
        const current = Number.isNaN(parts[i]) ? 0 : parts[i];
        if (current !== MINIMUM_VERSION[i]) return current < MINIMUM_VERSION[i];
    }

    return false;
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

