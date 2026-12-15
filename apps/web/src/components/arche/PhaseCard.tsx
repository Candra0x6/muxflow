type PhaseCardProps = { title: string; body: string };

export function PhaseCard({ title, body }: PhaseCardProps) {
  return (
    <div
      data-arche="Phase Card"
      className="flex w-[560px] shrink-0 flex-col items-center gap-[12px] tablet:w-[440px] tablet:gap-[8px] phone:w-[290px] phone:gap-[8px]"
    >
      <div data-arche="Heading" className="flex w-full justify-center">
        <h3 className="arche-card-title w-full text-center text-[46px]! leading-[46px]! text-black tablet:text-[30px]! tablet:leading-[32px]! phone:text-[26px]! phone:leading-[28px]!">
          {title}
        </h3>
      </div>
      <p className="arche-body w-full text-center">{body}</p>
    </div>
  );
}
