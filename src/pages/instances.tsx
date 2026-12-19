import {ReactNode, useEffect, useMemo, useState} from "react";
import {Instance, InstancesResponse} from "@/types/InstancesResponse.ts";
import {AlertTriangle, Check, Clock, ExternalLink, Lock, NotepadText, PlusIcon} from 'lucide-react'
import {Link} from "react-router";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogPortal,
    DialogTitle
} from "@/components/ui/dialog.tsx";
import {Input} from "@/components/ui/input"
import {ScrollArea, ScrollBar} from "@/components/ui/scroll-area"
import {LoadingSpinner} from "@/components/ui/Spinner.tsx";
import {Button} from "@/components/ui/button.tsx";
import {InstanceResponseError} from "@/types/InstanceResponseError.ts";
import {useToast} from "@/components/ui/use-toast.ts";
import {ApiError, apiGet, apiPost} from "@/lib/api.ts";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {getName, isOldVersion, isScanStale} from "@/lib/instance-utils.tsx";
import {InstanceDetails} from "@/components/instances/instance-details.tsx";

// All user-facing strings of this page live here so they can be moved to an i18n system later.
const STRINGS = {
    detailsHint: "If you want to see the scan result of a specific instance, click on the Details button.",
    legendHeading: "Legend",
    legendCurrentVersion: "Runs a current Etherpad version",
    legendOldVersion: "Runs an older version (older than 3.3.0)",
    legendNotPublic: "The instance is not public",
    legendStaleScan: "Not scanned for over 14 days",
    lastScannedColumn: "Last scanned",
    healthColumn: "Health",
    nameColumn: "Name",
    actionsColumn: "Actions",
    details: "Details",
    openWebsite: "Open the website of this instance",
} as const;

/**
 * Formats a timestamp for display: browser locale, unambiguous (e.g. "Mar 5, 2024").
 */
const formatDate = (timestamp: string): string =>
    new Date(timestamp).toLocaleDateString(undefined, {year: "numeric", month: "short", day: "numeric"});

/**
 * A status icon with a tooltip and a visually hidden accessible name.
 */
const StatusIcon = ({icon, label}: { icon: ReactNode; label: string }) => (
    <span className="inline-flex items-center" title={label}>
        <span aria-hidden="true">{icon}</span>
        <span className="sr-only">{label}</span>
    </span>
);


export const Instances = () => {
    const [instances, setInstances] = useState<InstancesResponse>()
    const [filterableVersions, setFilterableVersions] = useState<string[]>()
    const [filter, setFilter] = useState<string>("")
    const [filteredVersion, setFilteredVersion] = useState<string>("")
    const filteredInstances = useMemo(() => {
        let filteredInstances = instances?.instances

        if (filter.length >0) {
            filteredInstances = instances?.instances.filter((instance) => {
                return instance.name.includes(filter)
            })
        }

        if (filteredVersion.length > 0 ) {
            filteredInstances = filteredInstances?.filter((instance) => {
                return instance.scan.version.startsWith(filteredVersion)
            })
        }

        return filteredInstances
    }, [instances, filter, filteredVersion])
    const [dialogOpen, setDialogOpen] = useState(false)
    const [instance, setInstance] = useState<Instance>()
    const {toast} = useToast()

    useEffect(() => {
        const fetchInstances = async () => {
            const response = await apiGet<InstancesResponse>("/instances")
                setInstances(response)
                const filterableVersions = new Set<string>()
                response.instances.forEach((instance) => {
                    filterableVersions.add(instance.scan.version.substring(0, instance.scan.version.lastIndexOf(".")))
                })
                setFilterableVersions(
                    Array.from(filterableVersions).sort((a: string, b: string) =>
                        b.localeCompare(a, undefined, { numeric: true, sensitivity: "base" }),
                    ),
                )
        }

        void fetchInstances()
    }, [])

    if (!filteredInstances) return <LoadingSpinner/>

    return (
        <div className="flex flex-col h-screen"><h1 className="text-4xl font-bold mb-5">Scanned instances</h1>
            <p>
                This is an overview of all scanned Etherpad instances. You can start a new scan by entering the URL of
                the instance and clicking on the <code className="border border-gray-400 bg-accent">Start scan</code> button.
                <br/>
                {STRINGS.detailsHint}
            </p>
            <div className="flex flex-row mb-5 gap-5">
                <Input type="text" placeholder="Enter your Etherpad url"
                       className=" border border-gray-400 rounded-md px-2 py-1 focus:outline-none focus:border-blue-400"
                       onChange={(e) => {
                           setFilter(e.target.value);
                       }}/>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon">
                            <span className=" text-white">{filteredVersion? filteredVersion: '?'}</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="">
                        <DropdownMenuItem key={"Reset"} onClick={() => setFilteredVersion("")}>
                            Reset
                        </DropdownMenuItem>
                        {
                            filterableVersions?.map((version) => {
                                return (
                                    <DropdownMenuItem key={version} onClick={() => setFilteredVersion(version)}>
                                        {version}
                                    </DropdownMenuItem>
                                )
                            })
                        }
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <div className="md:m-5 mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <span className="font-semibold">{STRINGS.legendHeading}:</span>
                <span className="inline-flex items-center gap-1">
                    <Check className="h-4 w-4" aria-hidden="true"/>
                    {STRINGS.legendCurrentVersion}
                </span>
                <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-yellow-400" aria-hidden="true"/>
                    {STRINGS.legendOldVersion}
                </span>
                <span className="inline-flex items-center gap-1">
                    <Lock className="h-4 w-4 text-red-700" aria-hidden="true"/>
                    {STRINGS.legendNotPublic}
                </span>
                <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-orange-600" aria-hidden="true"/>
                    {STRINGS.legendStaleScan}
                </span>
            </div>
            <ScrollArea className="md:m-5 flex flex-col h-[70vh]">
                <table className="w-full table-fixed md:table-auto">
                    <thead>
                    <tr>
                        <th className="w-16 md:w-auto px-2 md:px-4 py-2 whitespace-nowrap">{STRINGS.healthColumn}</th>
                        <th className="md:w-full px-2 md:px-4 py-2 whitespace-nowrap">{STRINGS.nameColumn}</th>
                        <th className="hidden md:table-cell px-4 py-2 whitespace-nowrap">{STRINGS.lastScannedColumn}</th>
                        <th className="w-20 md:w-auto px-2 md:px-4 py-2 whitespace-nowrap">{STRINGS.actionsColumn}</th>
                    </tr>
                    </thead>
                    {filteredInstances.length > 0 ? <tbody className="">

                    {filteredInstances.map((instance) => {
                        return (
                            <tr key={instance.name}
                                className={isScanStale(instance.scan.scan_time) ? "bg-orange-50 dark:bg-orange-950" : undefined}>
                                <td className="border px-2 md:px-4 py-2">
                                    <div className={"flex flex-wrap items-center justify-center gap-2"}>
                                        {isOldVersion(instance.scan.version)
                                            ? <StatusIcon icon={<AlertTriangle className="h-4 w-4 text-yellow-400"/>}
                                                           label={STRINGS.legendOldVersion}/>
                                            : <StatusIcon icon={<Check className="h-4 w-4"/>}
                                                           label={STRINGS.legendCurrentVersion}/>}
                                        {instance.scan.is_public === false &&
                                            <StatusIcon icon={<Lock className="h-4 w-4 text-red-700"/>}
                                                         label={STRINGS.legendNotPublic}/>}
                                        {isScanStale(instance.scan.scan_time) &&
                                            <StatusIcon icon={<Clock className="h-4 w-4 text-orange-600"/>}
                                                         label={STRINGS.legendStaleScan}/>}
                                    </div>
                                </td>
                                <td className="border px-2 md:px-4 py-2 min-w-0 [overflow-wrap:anywhere]">
                                    <a href={instance.name} target="_blank" rel="noopener noreferrer"
                                       title={STRINGS.openWebsite}
                                       className="text-blue-600 underline hover:text-blue-800">
                                        {getName(instance)}
                                    </a>
                                    <div className="mt-1 text-xs text-muted-foreground md:hidden">
                                        {formatDate(instance.scan.scan_time)}
                                    </div>
                                </td>
                                <td className="hidden md:table-cell border px-4 py-2 whitespace-nowrap">
                                    <span>{formatDate(instance.scan.scan_time)}</span>
                                </td>
                                <td className="border px-2 md:px-4 py-2 text-etherpad">
                                    <Button variant="ghost" size="sm" className="gap-2"
                                            onClick={() => {
                                                setInstance(instance);
                                                setDialogOpen(true);
                                            }}>
                                        <NotepadText className="h-4 w-4"/>
                                        <span className="sr-only md:not-sr-only">{STRINGS.details}</span>
                                    </Button>
                                </td>
                            </tr>
                        );
                    })}
                    </tbody> : <tbody>
                    <tr>
                        <td className="text-center" colSpan={4}>No instance found for the url. You can request a scan via the button below</td>
                    </tr>
                    </tbody>}
                </table>
                <div className="w-full flex items-center mt-5">
                    {filteredInstances.length == 0 && <Button className="mx-auto" onClick={() => {
                        toast({
                            className: 'bg-green-500',
                            title: 'Scan started',
                            description: 'The scan has started, it will take some time to complete'
                        })

                        apiPost<Instance>('/scan', {
                            params: {
                                url: filter
                            }
                        })
                            .then((instance) => {
                                const resultingInstances: InstancesResponse = {
                                    ...instances,
                                    instances: [...instances?.instances!, instance]
                                }
                                setInstances(resultingInstances)
                                setInstance(instance)
                                setDialogOpen(true)

                            })
                            .catch((e: ApiError<InstanceResponseError>) => {
                                toast({
                                    className: 'bg-red-500',
                                    title: 'Error requesting scan',
                                    description: e.data?.error ?? 'Unknown error',
                                })
                            })
                    }}><PlusIcon/>Start scan</Button>
                    }
                </div>
                <ScrollBar orientation="vertical"/>
            </ScrollArea>
            <Dialog open={dialogOpen} onOpenChange={() => setDialogOpen(!dialogOpen)}>
                <DialogPortal>
                    <DialogContent style={{maxHeight: "100%", overflowY: "auto"}}>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <span>Scanned on: {new Date(instance?.scan.scan_time!).toLocaleString()}</span>
                                {instance && (
                                    <Link
                                        to={`/instances/${encodeURIComponent(instance.name.replace(/^https?:\/\//i, ""))}`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                        title="Open dedicated instance page"
                                        aria-label="Open dedicated instance page"
                                    >
                                        <ExternalLink className="h-4 w-4"/>
                                    </Link>
                                )}
                            </DialogTitle>
                            <DialogDescription>Instance: {instance && getName(instance)}</DialogDescription>
                        </DialogHeader>
                        {instance && <InstanceDetails instance={instance}/>}
                    </DialogContent>
                </DialogPortal>
            </Dialog>
        </div>

    )
}
