import type { ReactNode } from "react";
import { PanelEyebrow } from "./Panel";

export type PageHeadProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  className?: string;
};

export function PageHead({ eyebrow, title, description, aside, className = "" }: PageHeadProps) {
  return (
    <header
      className={`flex flex-wrap items-end justify-between gap-x-[24px] gap-y-[16px] border-b border-dashed border-arche-line pb-[24px] ${className}`}
    >
      <div className="min-w-0 max-w-[780px]">
        <PanelEyebrow text={eyebrow} />
        <h1 className="mt-[10px] font-serif text-[64px] leading-[60px] tracking-[-1.2px] text-black tablet:text-[48px] tablet:leading-[46px] phone:text-[38px] phone:leading-[38px]">
          {title}
        </h1>
        {description && (
          <p className="arche-mono mt-[12px] max-w-[68ch] text-[14px] leading-[22px] text-app-muted phone:text-[13px]">
            {description}
          </p>
        )}
      </div>
      {aside && <div className="flex shrink-0 flex-wrap items-center gap-[10px]">{aside}</div>}
    </header>
  );
}
