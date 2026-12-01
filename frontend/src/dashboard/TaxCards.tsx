import type { ReactNode } from "react";
import { Link } from "react-router";

import type { components } from "@/api/schema.gen";
import { routes } from "@/app/routes";
import { formatKrw } from "@/format/money";

type Schemas = components["schemas"];

const TITLE = "절세 계좌";

const LINK_CLASS = "font-medium text-primary underline underline-offset-4";

const percent = new Intl.NumberFormat("ko-KR", { style: "percent", maximumFractionDigits: 1 });

interface Card<F> {
  status: Schemas["CardPensionFigures"]["status"];
  figures?: F | null;
  missingRuleYear?: number | null;
}

function cardBody<F>(card: Card<F>, renderFigures: (figures: F) => ReactNode): ReactNode {
  switch (card.status) {
    case "NO_ACCOUNT":
      return (
        <Link to={routes.accounts} className={LINK_CLASS}>
          계좌 추가
        </Link>
      );
    case "RULES_MISSING":
      return <p className="text-muted-foreground">{`${String(card.missingRuleYear)}년 세법 값 없음`}</p>;
    case "OK":
      return card.figures == null ? null : renderFigures(card.figures);
  }
}

function CardRow<F>({
  title,
  card,
  renderFigures,
}: {
  title: string;
  card: Card<F>;
  renderFigures: (figures: F) => ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex flex-wrap items-baseline gap-x-4 gap-y-1 surface p-4 text-sm tabular-nums"
    >
      <p className="font-medium">{title}</p>
      {cardBody(card, renderFigures)}
    </div>
  );
}

function pensionCredit(credit: Schemas["PensionFigures"]["credit"]) {
  if (credit == null) {
    return (
      <Link to={routes.accounts} className={LINK_CLASS}>
        세액공제율 구간 설정
      </Link>
    );
  }
  return <p>{`세액공제 예상 ${formatKrw(credit.expected)} (${percent.format(credit.rate)})`}</p>;
}

function pensionFigures(figures: Schemas["PensionFigures"]) {
  return (
    <>
      <p>{`올해 납입 ${formatKrw(figures.paidThisYear)} / 세액공제 한도 ${formatKrw(figures.creditLimit)}`}</p>
      {pensionCredit(figures.credit)}
      <p className="text-muted-foreground">{`12월 31일까지 ${String(figures.daysLeft)}일`}</p>
      <p className="text-muted-foreground">{`월 ${formatKrw(figures.monthlyNeeded)}씩`}</p>
    </>
  );
}

function isaFigures(figures: Schemas["IsaFigures"]) {
  return (
    <>
      <p>{`올해 납입 ${formatKrw(figures.paidThisYear)} / 납입 가능 ${formatKrw(figures.annualAvailable)}`}</p>
      <p className="text-muted-foreground">{`만기 ${figures.maturityDate}`}</p>
      <p className="text-muted-foreground">{`연금 이전 마감 ${figures.transferDeadline}`}</p>
    </>
  );
}

export function TaxCards({ cards, failed }: { cards: Schemas["TaxCardResponse"] | undefined; failed: boolean }) {
  if (cards === undefined && !failed) {
    return null;
  }
  return (
    <section aria-label={TITLE} className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{TITLE}</h2>
      {cards === undefined ? (
        <p className="text-sm text-muted-foreground">절세 카드를 불러오지 못했습니다.</p>
      ) : (
        <>
          <CardRow title="연금저축" card={cards.pension} renderFigures={pensionFigures} />
          <CardRow title="ISA" card={cards.isa} renderFigures={isaFigures} />
        </>
      )}
    </section>
  );
}
