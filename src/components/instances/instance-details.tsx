import {AlertTriangle, Lock} from "lucide-react";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card.tsx";
import {Instance} from "@/types/InstancesResponse.ts";
import {getCertificateStatus, getDbFailures, isOldVersion, renderPluginInfo} from "@/lib/instance-utils.tsx";
import {useTranslation} from "react-i18next";
import {formatDate, formatNumber} from "@/localization/i18n";

type InstanceDetailsProps = {
    instance: Instance;
}

export const InstanceDetails = ({instance}: InstanceDetailsProps) => {
    const {t} = useTranslation();
    const dbFailures = getDbFailures(instance);
    const certificateStatus = getCertificateStatus(instance);

    return (
        <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card>
                    <CardHeader>
                        <CardTitle>{t("scanner.instance.details.version")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p>{instance.scan.version}</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>{t("scanner.instance.details.apiLevel")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p>{instance.scan.api_version}</p>
                    </CardContent>
                </Card>

                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle>{t("scanner.instance.details.health")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="list-disc ml-5">
                            {instance.scan.websocket_available !== null && (
                                <li>
                                    {instance.scan.websocket_available
                                        ? t("scanner.instance.details.websocketSupportedYes")
                                        : <span className="text-red-700">{t("scanner.instance.details.websocketSupportedNo")}</span>}
                                </li>
                            )}
                            <li data-testid="certificate-status" data-status={certificateStatus}>
                                {certificateStatus === "invalid"
                                    ? <span className="text-red-700 font-bold">{t("scanner.instance.details.certificate.invalid")}</span>
                                    : t(`scanner.instance.details.certificate.${certificateStatus}`)}
                            </li>
                            <li>{t("scanner.instance.details.dbFailures", {count: dbFailures, formattedCount: formatNumber(dbFailures)})}</li>
                        </ul>
                    </CardContent>
                </Card>

                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle>{t("scanner.instance.details.plugins")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="list-disc ml-5">
                            {instance.scan.plugin_data.map((plugin) => (
                                <li key={plugin.name}>{renderPluginInfo(plugin)}</li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            </div>

            {isOldVersion(instance.scan.version) && (
                <span className="flex gap-5">
                    <AlertTriangle className="text-yellow-400 w-16 h-16"/>
                    <span className="text-red-700 font-bold mt-2">{t("scanner.instance.details.outdatedVersion")}</span>
                </span>
            )}
            {instance.scan.is_public === false && (
                <span className="flex gap-5">
                    <Lock className="text-red-700 w-16 h-16"/>
                    <span className="font-bold mt-2">{t("scanner.instance.details.notPublic")}</span>
                </span>
            )}
            <span>{t("scanner.instance.details.firstSeen", {date: formatDate(instance.first_seen)})}</span>
        </div>
    );
};

