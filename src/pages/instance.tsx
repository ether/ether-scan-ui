import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { Instance, InstancesResponse } from "@/types/InstancesResponse.ts";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { LoadingSpinner } from "@/components/ui/Spinner.tsx";
import { apiGet } from "@/lib/api.ts";
import {findInstanceByName, getName} from "@/lib/instance-utils.tsx";
import { InstanceDetails } from "@/components/instances/instance-details.tsx";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/localization/i18n";

/** Which error the single instance page ran into, translated at render time so language switches apply. */
type InstanceErrorKind = "notFound" | "fetchFailed";

interface InstanceError {
    kind: InstanceErrorKind;
    /** The requested instance URL ("notFound") or the technical reason ("fetchFailed"). */
    detail?: string;
}

export const InstanceDetail = () => {
    const { t } = useTranslation();
    const { name } = useParams<{ name: string }>();
    const [instance, setInstance] = useState<Instance>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<InstanceError>();

    useEffect(() => {
        const previousTitle = document.title;
        if (instance) {
            document.title = t("scanner.instance.documentTitle", {name: getName(instance)});
        }

        return () => {
            document.title = previousTitle;
        };
        // `t` changes with the language, so the title is retranslated when the user switches it.
    }, [instance, t]);

    useEffect(() => {
        const fetchInstance = async () => {
            try {
                // Fetch all instances and find the one matching the name parameter
                const response = await apiGet<InstancesResponse>("/instances");
                const decodedName = decodeURIComponent(name || "");
                const found = findInstanceByName(response.instances, decodedName);

                if (found) {
                    setInstance(found);
                } else {
                    setError({kind: "notFound", detail: decodedName});
                }
            } catch (err) {
                setError({kind: "fetchFailed", detail: err instanceof Error ? err.message : undefined});
            } finally {
                setLoading(false);
            }
        };

        void fetchInstance();
    }, [name]);

    if (loading) return <LoadingSpinner />;

    if (error) {
        return (
            <div className="p-5">
                <h1 className="text-4xl font-bold mb-5">{t("scanner.instance.title")}</h1>
                <Card>
                    <CardContent className="pt-6">
                        <p className="text-red-700">
                            {error.kind === "notFound"
                                ? t("scanner.instance.error.notFound", {name: error.detail})
                                : t("scanner.instance.error.fetchFailed", {message: error.detail ?? t("scanner.error.unknown")})}
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (!instance) {
        return (
            <div className="p-5">
                <h1 className="text-4xl font-bold mb-5">{t("scanner.instance.title")}</h1>
                <Card>
                    <CardContent className="pt-6">
                        <p className="text-red-700">{t("scanner.instance.notFound")}</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="p-5">
            <h1 className="text-4xl font-bold mb-5">{t("scanner.instance.title")}</h1>
            <h2 className="text-2xl mb-5">{getName(instance)}</h2>
            <p className="mb-5">
                {t("scanner.instance.scannedOn", {date: formatDate(instance.scan.scan_time)})}
            </p>

            <InstanceDetails instance={instance} />
        </div>
    );
};

