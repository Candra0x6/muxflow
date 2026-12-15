import { ASSETS, BUYER, BUYER_SHORT, CTA, PRIMARY, PRIMARY_SHORT } from "./content";
import { Button } from "./primitives/Button";
import { LiveRate } from "./LiveRate";
import { Cross } from "./primitives/Square";
import { HalftoneImage } from "./primitives/HalftoneImage";
import { LoadFade } from "./primitives/LoadFade";
import { Reveal } from "./primitives/Reveal";
import { TextReveal } from "./primitives/TextReveal";

const TOP_FADE = "linear-gradient(180deg, #F5F5F5 1.724%, rgba(245,245,245,0) 21.983%, rgba(245,245,245,0) 52.586%)";
const BOTTOM_FADE = "linear-gradient(180deg, #F5F5F5 4.741%, rgba(245,245,245,.81) 11.207%, rgba(245,245,245,0) 52.586%)";

export function Cta() {
  return (
    <section
      data-arche="Desktop"
      className="arche-rails relative isolate flex min-h-[556px] w-full shrink-0 flex-col items-center justify-center py-[100px] tablet:min-h-[401px] tablet:px-[30px] phone:h-auto phone:px-[15px]"
    >
      <div data-arche="Background Image" className="absolute inset-0 overflow-hidden">
        <LoadFade kind="overshoot" className="absolute inset-0 z-[1]">
          <HalftoneImage src={ASSETS.cta} width={1672} height={941} className="object-cover object-center" />
        </LoadFade>
        <div aria-hidden className="absolute inset-0 z-[2]" style={{ background: TOP_FADE }} />
        <div aria-hidden className="absolute inset-0 z-[2] rotate-180" style={{ background: BOTTOM_FADE }} />
      </div>
      <div
        data-arche="Content"
        className="relative z-[6] flex w-[1335px] shrink-0 flex-col gap-[16px] tablet:w-full phone:w-full"
      >
        <div data-arche="Eyebrow" className="flex items-center gap-[8px] phone:gap-[4px]">
          <Cross />
          <LiveRate fallback={CTA.eyebrow} className="arche-eyebrow text-black" />
        </div>
        <div data-arche="Heading" className="flex flex-col gap-[16px] phone:gap-[8px]">
          <TextReveal
            as="h2"
            text={CTA.title}
            preset="heading"
            className="arche-h2 w-[620px] max-w-full text-black tablet:w-[420px] phone:w-auto"
          />
          <TextReveal text={CTA.body} preset="body" className="arche-body w-[680px] max-w-full tablet:w-[480px] phone:w-auto" />
          <div data-arche="Button" className="flex items-center gap-[20px] pt-[20px] phone:gap-[12px] phone:pt-[10px]">
            <Reveal delay={0.6} className="flex items-center gap-[20px] phone:gap-[12px]">
              <div className="flex items-center gap-[20px] phone:hidden">
                <Button variant="primaryLarge" {...PRIMARY} />
                <Button variant="secondary" {...BUYER} />
              </div>
              <div className="hidden items-center gap-[12px] phone:flex">
                <Button variant="primarySmall" {...PRIMARY_SHORT} />
                <Button variant="secondarySmall" {...BUYER_SHORT} />
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
