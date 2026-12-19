import {ImgHTMLAttributes} from "react";
import {createPortal} from "react-dom";
import {Card} from "@/components/ui/card.tsx";
import {useTranslation} from "react-i18next";

export interface ISpinnerProps extends ImgHTMLAttributes<HTMLImageElement> {
    size?: number;
}

export const LoadingSpinner = ({
                                   size = 128,
                                   ...props
                               }: ISpinnerProps) => {
    const {t} = useTranslation();

    return createPortal(
        <div className="flex pl-5 pr-5 pt-2 pb-2 rounded" id="loading-inner">
            <Card className="border-border bg-accent">
                <img width={size} height={size} src='/brand.svg' {...props} alt={t("scanner.loading.alt")}/>
                <div style={{textAlign: 'center'}}>
                    <span  className="ml-2 loading">{t("scanner.loading.label")}<span>.</span><span>.</span><span>.</span></span>
                </div>
            </Card>
        </div>, document.getElementById('loading')!)

};
