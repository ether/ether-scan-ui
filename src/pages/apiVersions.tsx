import {StatsResponse} from "@/types/StatsResponse.ts";
import {FC, useMemo} from "react";
import {Bar} from "react-chartjs-2";
import "chart.js/auto";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card.tsx";
import {LoadingSpinner} from "@/components/ui/Spinner.tsx";
import {useTranslation} from "react-i18next";

type ApiVersionsProps = {
    stats: StatsResponse
}

export const ApiVersions: FC<ApiVersionsProps> = ({stats}) => {
    const {t} = useTranslation()
    const labels = useMemo(()=>Object.keys(stats.api_versions),
        [stats])
    const data = useMemo(()=>{
            return [
                {
                    label: t("scanner.statistics.apiVersions.dataset"),
                    data: Object.values(stats.api_versions),
                    backgroundColor: "#44b492",
                },

            ]
        },
        [stats, t])

    if(!labels||!data) return <LoadingSpinner/>

   return <Card>
       <CardHeader>
           <CardTitle className="font-bold text-xl">{t("scanner.statistics.apiVersions.title")}</CardTitle>
       </CardHeader>
       <CardContent>
           <Bar
               data={
                   {labels,datasets:data}
               }/>

       </CardContent>
       </Card>
}
