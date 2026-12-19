import {useEffect, useState} from "react";
import {ScrollArea, ScrollBar} from "@/components/ui/scroll-area.tsx";
import {Instance, InstancesResponse} from "@/types/InstancesResponse.ts";
import {apiGet} from "@/lib/api.ts";
import {LoadingSpinner} from "@/components/ui/Spinner.tsx";
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from "@/components/ui/card.tsx";
import {Button} from "@/components/ui/button.tsx";
import {Trans, useTranslation} from "react-i18next";
import {decodeHtmlEntities} from "@/lib/instance-utils.tsx";

export const Home = ()=>{
    const [instances, setInstances] = useState<Instance[]>()
    const {t} = useTranslation()

    const hasFailures = (instance: Instance) : boolean => {
        return instance.scan.db_reads_failed > 0 || instance.scan.db_writes_failed > 0
    }

    useEffect(() => {
        apiGet<InstancesResponse>("/instances")
            .then((res) => {
                const topInstances : Instance[] = []
                res.instances.forEach((instance) => {
                    if (instance.scan.is_public && instance.scan.websocket_available && !hasFailures(instance) && instance.name.startsWith('https://') && instance.scan.version.replaceAll(".", "") > "27") {
                        topInstances.push(instance)
                    }
                })
                topInstances.sort((a, b) => {
                    if (a.scan.mean_connects === null || b.scan.mean_connects === null) {
                        return 0
                    }

                    return a.scan.mean_connects < b.scan.mean_connects ? 1 : -1
                })
                setInstances(Array.from(topInstances))
            })
    }, [])

    return (
        <ScrollArea className="flex flex-col m-5 h-[99%]">
            <h1 className="text-4xl font-bold mb-5">{t("scanner.home.title")}</h1>
            <p className="mb-3">
                <Trans
                    i18nKey="scanner.home.intro"
                    components={{
                        strong: <strong>Etherpad Scanner</strong>,
                        etherpad: <a href="https://etherpad.org" className="underline hover:opacity-80" target="_blank" rel="noreferrer">Etherpad</a>,
                        etherScan: <a href="https://github.com/gared/ether-scan" className="underline hover:opacity-80" target="_blank" rel="noreferrer">ether-scan</a>,
                    }}
                />
            </p>
            <p className="mb-3">
                <Trans
                    i18nKey="scanner.home.analyse"
                    components={{
                        any: <em>any</em>,
                        scan: <strong>{t("scanner.nav.scan")}</strong>,
                    }}
                />
            </p>
            <p className="mb-2 font-medium">
                {t("scanner.home.bestInstances")}
            </p>
            {instances && instances.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                    {instances.map((instance) => {
                        const displayUrl = instance.name.replace(/^https?:\/\//i, "").replace(/\/$/, "");
                        const title = instance.scan.title ? decodeHtmlEntities(instance.scan.title) : displayUrl;
                        return (
                            <Card key={instance.name} className="flex flex-col hover:shadow-md transition-shadow">
                                <CardHeader className="pb-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <CardTitle className="text-base leading-tight">{title}</CardTitle>
                                        <span className="shrink-0 text-xs font-mono bg-muted text-muted-foreground rounded px-1.5 py-0.5">
                                            {t("scanner.common.version", {version: instance.scan.version})}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">{displayUrl}</p>
                                </CardHeader>
                                <CardContent className="flex-1 pb-3">
                                    {instance.scan.plugins.length > 0 ? (
                                        <div className="flex flex-wrap gap-1">
                                            {instance.scan.plugins.slice(0, 8).map((plugin) => (
                                                <span
                                                    key={plugin}
                                                    className="text-xs bg-secondary text-secondary-foreground rounded-full px-2 py-0.5"
                                                >
                                                    {plugin}
                                                </span>
                                            ))}
                                            {instance.scan.plugins.length > 8 && (
                                                <span className="text-xs text-muted-foreground rounded-full px-2 py-0.5 border">
                                                    {t("scanner.home.plugins.more", {count: instance.scan.plugins.length - 8})}
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground italic">{t("scanner.home.plugins.none")}</p>
                                    )}
                                </CardContent>
                                <CardFooter className="pt-0">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => window.open(instance.name, "_blank")}
                                    >
                                        {t("scanner.home.openInstance")}
                                    </Button>
                                </CardFooter>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <div className="flex justify-center py-12">
                    <LoadingSpinner/>
                </div>
            )}
            <ScrollBar orientation="vertical"/>
        </ScrollArea>
    )
}
