import {NavItem} from "@/components/dashboard-nav.tsx";

// `title` holds an i18n key; it is translated where the navigation is rendered (see DashboardNav),
// so the labels follow the language the user picked.


export const navItems: NavItem[] = [
    {
        title: "scanner.nav.home",
        href: "/",
        icon: "home",
        label: "scanner.nav.home",
    },
    {
        title: "scanner.nav.statistics",
        href: "/statistics",
        icon: "statistics",
        label: "scanner.nav.statistics",
    },
    {
        title: "scanner.nav.instances",
        href: "/instances",
        icon: "instances",
        label: "scanner.nav.instances",
    }
]
