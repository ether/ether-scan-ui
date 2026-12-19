import {useTranslation} from "react-i18next";

export const Scan = () => {
    const {t} = useTranslation();

    return (
        <div>
        <h1>{t("scanner.scan.title")}</h1>
        </div>
    )
}
