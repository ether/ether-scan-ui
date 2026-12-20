"use client";
import {CheckIcon} from "@radix-ui/react-icons";
import {Languages as LanguagesIcon} from "lucide-react";
import {useTranslation} from "react-i18next";

import {Button} from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {availableLanguages} from "@/localization/i18n";

/**
 * Renders a language code ("de") in that very language ("Deutsch"), so translators can always find
 * their own language. Falls back to the raw code for languages Intl does not know.
 */
const nativeName = (code: string): string => {
    try {
        return new Intl.DisplayNames([code], {type: "language"}).of(code) ?? code;
    } catch {
        return code;
    }
};

export default function LanguagePicker() {
    const {i18n, t} = useTranslation();
    const languages = availableLanguages();
    // The full resolved code ("pt-BR"), so a regional entry is marked active instead of its base language.
    const currentLanguage = (i18n.resolvedLanguage ?? i18n.language ?? "en").toLowerCase();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={t("scanner.language.label")}>
                    <LanguagesIcon className="h-[1.2rem] w-[1.2rem]"/>
                    <span className="sr-only">{t("scanner.language.label")}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {languages.map((language) => (
                    <DropdownMenuItem
                        key={language}
                        onClick={() => void i18n.changeLanguage(language)}
                        className="gap-2"
                    >
                        <span className="w-4">
                            {/* Locale files are named after lowercase translatewiki codes, compare loosely. */}
                            {currentLanguage === language.toLowerCase() && <CheckIcon className="h-4 w-4"/>}
                        </span>
                        {nativeName(language)}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
