import {Plugins} from "@/pages/plugins.tsx";
import {useEffect, useState} from "react";
import {StatsResponse} from "@/types/StatsResponse.ts";
import {ApiVersions} from "@/pages/apiVersions.tsx";
import {InstancesByVersion} from "@/pages/instancesByVersion.tsx";
import {ScrollArea, ScrollBar} from "@/components/ui/scroll-area.tsx";
import {LoadingSpinner} from "@/components/ui/Spinner.tsx";
import {apiGet} from "@/lib/api.ts";
import {Trans, useTranslation} from "react-i18next";

export const Statistics = ()=>{
    const [stats, setStats] = useState<StatsResponse>()
    const {t} = useTranslation()

    useEffect(() => {
        apiGet<StatsResponse>("/stats")
            .then((res)=>{
                setStats(res)
            })
    }, [])

    if (!stats) return <LoadingSpinner/>

    return (
        <ScrollArea className="flex flex-col m-5 h-[99%]">
            <h1 className="text-4xl font-bold mb-5">{t("scanner.statistics.title")}</h1>
            <p>
                <Trans
                    i18nKey="scanner.statistics.intro"
                    components={{
                        scanner: <a href="https://github.com/gared/ether-scan">etherpad scanner</a>,
                    }}
                />
            </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Plugins stats={stats}/>
                    <ApiVersions stats={stats}/>
                    <div className="col-span-1 md:col-span-2">
                        <InstancesByVersion/>
                    </div>
                </div>
                <ScrollBar orientation="vertical"/>
        </ScrollArea>
    )
}
