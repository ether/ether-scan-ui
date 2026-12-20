import {MouseEvent, ReactNode, useEffect, useMemo, useState} from "react";
import {Instance, InstancesResponse} from "@/types/InstancesResponse.ts";
import {AlertTriangle, Check, Clock, ExternalLink, Lock, NotepadText, PlusIcon} from 'lucide-react'
import {Link, useLocation, useSearchParams} from "react-router";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogPortal,
    DialogTitle
} from "@/components/ui/dialog.tsx";
import {Input} from "@/components/ui/input"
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
import {Trans, useTranslation} from "react-i18next";
import {formatDate} from "@/localization/i18n";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious
} from "@/components/ui/pagination.tsx";

/**
 * Formats a scan timestamp for display: unambiguous and in the language the user selected
 * (e.g. "Mar 5, 2024").
 */
const SCAN_DATE_OPTIONS: Intl.DateTimeFormatOptions = {year: "numeric", month: "short", day: "numeric"};

/** Same as {@link SCAN_DATE_OPTIONS} plus the time, used where the exact scan moment matters. */
const SCAN_DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {...SCAN_DATE_OPTIONS, hour: "2-digit", minute: "2-digit"};

/** Number of instances rendered per page (keeps the DOM small enough for slow phone browsers). */
const PAGE_SIZE = 50;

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

    // The current page lives in the URL (?page=N) so that the back button from a detail
    // page returns to the same page.
    const [searchParams, setSearchParams] = useSearchParams()
    const requestedPage = Number.parseInt(searchParams.get("page") ?? "1", 10)
    const totalInstances = filteredInstances?.length ?? 0
    const totalPages = Math.max(1, Math.ceil(totalInstances / PAGE_SIZE))
    const currentPage = Math.min(Number.isNaN(requestedPage) || requestedPage < 1 ? 1 : requestedPage, totalPages)
    const rangeStart = (currentPage - 1) * PAGE_SIZE
    const paginatedInstances = filteredInstances?.slice(rangeStart, rangeStart + PAGE_SIZE)

    const location = useLocation()

    /** Builds the URL for a given page, keeping any other query params (page 1 drops the param). */
    const pageHref = (page: number) => {
        const params = new URLSearchParams(searchParams)
        if (page <= 1) params.delete("page")
        else params.set("page", String(page))
        const qs = params.toString()
        return `${location.pathname}${qs ? `?${qs}` : ""}`
    }

    const goToPage = (page: number) => {
        const target = Math.min(Math.max(page, 1), totalPages)
        const params = new URLSearchParams(searchParams)
        if (target <= 1) params.delete("page")
        else params.set("page", String(target))
        setSearchParams(params)
    }

    /** Client-side navigation handler for pagination links (real <a> elements with href). */
    const handlePageClick = (page: number) => (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault()
        goToPage(page)
    }

    // Scroll the page's only scroll container back to the top when the page changes.
    useEffect(() => {
        document.querySelector("main")?.scrollTo({top: 0})
    }, [currentPage])

    const [dialogOpen, setDialogOpen] = useState(false)
    const [instance, setInstance] = useState<Instance>()
    const {toast} = useToast()
    const {t} = useTranslation()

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
        <div className="p-4 md:p-5"><h1 className="text-4xl font-bold mb-5">{t("scanner.instances.title")}</h1>
            <p>
                <Trans
                    i18nKey="scanner.instances.intro"
                    components={{startScan: <code className="border border-gray-400 bg-accent">{t("scanner.instances.startScan")}</code>}}
                />
                <br/>
                {t("scanner.instances.detailsHint")}
            </p>
            <div className="flex flex-row mb-5 gap-5">
                <Input type="text" placeholder={t("scanner.instances.filter.placeholder")}
                       className=" border border-gray-400 rounded-md px-2 py-1 focus:outline-none focus:border-blue-400"
                       onChange={(e) => {
                           setFilter(e.target.value);
                           setSearchParams({}, {replace: true});
                       }}/>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon">
                            <span className=" text-white">{filteredVersion? filteredVersion: '?'}</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="">
                        <DropdownMenuItem key={"Reset"} onClick={() => {
                            setFilteredVersion("");
                            setSearchParams({}, {replace: true});
                        }}>
                            {t("scanner.instances.filter.reset")}
                        </DropdownMenuItem>
                        {
                            filterableVersions?.map((version) => {
                                return (
                                    <DropdownMenuItem key={version} onClick={() => {
                                        setFilteredVersion(version);
                                        setSearchParams({}, {replace: true});
                                    }}>
                                        {version}
                                    </DropdownMenuItem>
                                )
                            })
                        }
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <span className="font-semibold">{t("scanner.instances.legend.heading")}:</span>
                <span className="inline-flex items-center gap-1">
                    <Check className="h-4 w-4" aria-hidden="true"/>
                    {t("scanner.instances.legend.currentVersion")}
                </span>
                <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-yellow-400" aria-hidden="true"/>
                    {t("scanner.instances.legend.oldVersion")}
                </span>
                <span className="inline-flex items-center gap-1">
                    <Lock className="h-4 w-4 text-red-700" aria-hidden="true"/>
                    {t("scanner.instances.legend.notPublic")}
                </span>
                <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-orange-600" aria-hidden="true"/>
                    {t("scanner.instances.legend.staleScan")}
                </span>
            </div>
            {totalInstances > 0 && (
                <p className="mb-3 text-sm text-muted-foreground">
                    {t("scanner.instances.count", {
                        count: totalInstances,
                        start: rangeStart + 1,
                        end: Math.min(rangeStart + PAGE_SIZE, totalInstances),
                    })}
                </p>
            )}
            <table className="w-full table-fixed md:table-auto">
                <thead>
                <tr>
                    <th className="w-16 md:w-auto px-2 md:px-4 py-2 whitespace-nowrap">{t("scanner.instances.table.health")}</th>
                    <th className="md:w-full px-2 md:px-4 py-2 whitespace-nowrap">{t("scanner.instances.table.name")}</th>
                    <th className="hidden md:table-cell px-4 py-2 whitespace-nowrap">{t("scanner.instances.table.lastScanned")}</th>
                    <th className="w-20 md:w-auto px-2 md:px-4 py-2 whitespace-nowrap">{t("scanner.instances.table.actions")}</th>
                </tr>
                </thead>
                {filteredInstances.length > 0 ? <tbody className="">

                {paginatedInstances?.map((instance) => {
                    return (
                        <tr key={instance.name}
                            className={isScanStale(instance.scan.scan_time) ? "bg-orange-50 dark:bg-orange-950" : undefined}>
                            <td className="border px-2 md:px-4 py-2">
                                <div className={"flex flex-wrap items-center justify-center gap-2"}>
                                    {isOldVersion(instance.scan.version)
                                        ? <StatusIcon icon={<AlertTriangle className="h-4 w-4 text-yellow-400"/>}
                                                       label={t("scanner.instances.legend.oldVersion")}/>
                                        : <StatusIcon icon={<Check className="h-4 w-4"/>}
                                                       label={t("scanner.instances.legend.currentVersion")}/>}
                                    {instance.scan.is_public === false &&
                                        <StatusIcon icon={<Lock className="h-4 w-4 text-red-700"/>}
                                                     label={t("scanner.instances.legend.notPublic")}/>}
                                    {isScanStale(instance.scan.scan_time) &&
                                        <StatusIcon icon={<Clock className="h-4 w-4 text-orange-600"/>}
                                                     label={t("scanner.instances.legend.staleScan")}/>}
                                </div>
                            </td>
                            <td className="border px-2 md:px-4 py-2 min-w-0 [overflow-wrap:anywhere]">
                                <a href={instance.name} target="_blank" rel="noopener noreferrer"
                                   title={t("scanner.instances.openWebsite")}
                                   className="text-blue-600 underline hover:text-blue-800">
                                    {getName(instance)}
                                </a>
                                <div className="mt-1 text-xs text-muted-foreground md:hidden">
                                    {formatDate(instance.scan.scan_time, SCAN_DATE_OPTIONS)}
                                </div>
                            </td>
                            <td className="hidden md:table-cell border px-4 py-2 whitespace-nowrap">
                                <span>{formatDate(instance.scan.scan_time, SCAN_DATE_OPTIONS)}</span>
                            </td>
                            <td className="border px-2 md:px-4 py-2 text-etherpad">
                                <Button variant="ghost" size="sm" className="gap-2" asChild>
                                    <Link to={`/instances/${encodeURIComponent(instance.name.replace(/^https?:\/\//i, ""))}`}>
                                        <NotepadText className="h-4 w-4"/>
                                        <span className="sr-only md:not-sr-only">{t("scanner.instances.details")}</span>
                                    </Link>
                                </Button>
                            </td>
                        </tr>
                    );
                })}
                </tbody> : <tbody>
                <tr>
                    <td className="text-center" colSpan={4}>{t("scanner.instances.empty")}</td>
                </tr>
                </tbody>}
            </table>
            {totalPages > 1 && (
                <Pagination className="mt-5">
                    <PaginationContent className="flex-wrap justify-center">
                        <PaginationItem>
                            {currentPage > 1
                                ? <PaginationPrevious className="cursor-pointer select-none"
                                                      href={pageHref(currentPage - 1)}
                                                      onClick={handlePageClick(currentPage - 1)}/>
                                : <PaginationPrevious aria-disabled="true" tabIndex={-1}
                                                      className="pointer-events-none opacity-50"/>}
                        </PaginationItem>
                        <PaginationItem>
                            <PaginationLink className="cursor-pointer" isActive={currentPage === 1}
                                            href={pageHref(1)}
                                            onClick={handlePageClick(1)}>1</PaginationLink>
                        </PaginationItem>
                        {(() => {
                            const items: (number | "ellipsis")[] = []
                            const firstMiddle = Math.max(2, currentPage - 1)
                            const lastMiddle = Math.min(totalPages - 1, currentPage + 1)
                            if (firstMiddle > 2) items.push("ellipsis")
                            for (let page = firstMiddle; page <= lastMiddle; page++) items.push(page)
                            if (lastMiddle < totalPages - 1) items.push("ellipsis")
                            return items.map((item, index) => item === "ellipsis"
                                ? <PaginationItem key={`ellipsis-${index}`}><PaginationEllipsis/></PaginationItem>
                                : <PaginationItem key={item}>
                                    <PaginationLink className="cursor-pointer" isActive={currentPage === item}
                                                    href={pageHref(item)}
                                                    onClick={handlePageClick(item)}>{item}</PaginationLink>
                                </PaginationItem>)
                        })()}
                        <PaginationItem>
                            <PaginationLink className="cursor-pointer" isActive={currentPage === totalPages}
                                            href={pageHref(totalPages)}
                                            onClick={handlePageClick(totalPages)}>{totalPages}</PaginationLink>
                        </PaginationItem>
                        <PaginationItem>
                            {currentPage < totalPages
                                ? <PaginationNext className="cursor-pointer select-none"
                                                  href={pageHref(currentPage + 1)}
                                                  onClick={handlePageClick(currentPage + 1)}/>
                                : <PaginationNext aria-disabled="true" tabIndex={-1}
                                                  className="pointer-events-none opacity-50"/>}
                        </PaginationItem>
                    </PaginationContent>
                </Pagination>
            )}
            <div className="w-full flex items-center mt-5">
                {filteredInstances.length == 0 && <Button className="mx-auto" onClick={() => {
                    toast({
                        className: 'bg-green-500',
                        title: t("scanner.instances.scan.toast.started"),
                        description: t("scanner.instances.scan.toast.startedDescription")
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
                                title: t("scanner.instances.scan.toast.error"),
                                description: e.data?.error ?? t("scanner.error.unknown"),
                            })
                        })
                }}><PlusIcon/>{t("scanner.instances.startScan")}</Button>
                }
            </div>
            <Dialog open={dialogOpen} onOpenChange={() => setDialogOpen(!dialogOpen)}>
                <DialogPortal>
                    <DialogContent style={{maxHeight: "100%", overflowY: "auto"}}>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <span>{instance && t("scanner.instances.dialog.scannedOn", {date: formatDate(instance.scan.scan_time, SCAN_DATE_TIME_OPTIONS)})}</span>
                                {instance && (
                                    <Link
                                        to={`/instances/${encodeURIComponent(instance.name.replace(/^https?:\/\//i, ""))}`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                        title={t("scanner.instances.dialog.openPage")}
                                        aria-label={t("scanner.instances.dialog.openPage")}
                                    >
                                        <ExternalLink className="h-4 w-4"/>
                                    </Link>
                                )}
                            </DialogTitle>
                            <DialogDescription>{t("scanner.instances.dialog.instance", {name: instance ? getName(instance) : ""})}</DialogDescription>
                        </DialogHeader>
                        {instance && <InstanceDetails instance={instance}/>}
                    </DialogContent>
                </DialogPortal>
            </Dialog>
        </div>

    )
}
