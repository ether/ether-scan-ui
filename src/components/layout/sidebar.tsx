import { DashboardNav } from "@/components/dashboard-nav";
import { navItems } from "@/constants/data";
import { cn } from "@/lib/utils";
import {useTranslation} from "react-i18next";

export default function Sidebar() {
    const {t} = useTranslation();

    return (
        <nav
            className={cn(`relative hidden h-screen border-r pt-16 md:block w-72`)}
        >
            <div className="space-y-4 py-4">
                <div className="px-3 py-2">
                    <div className="space-y-1">
                        <h2 className="mb-2 px-4 text-xl font-semibold tracking-tight">
                            {t("scanner.nav.overview")}
                        </h2>
                        <DashboardNav items={navItems} />
                    </div>
                </div>
            </div>
        </nav>
    );
}
