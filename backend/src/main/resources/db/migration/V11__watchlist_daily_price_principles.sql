CREATE TABLE watchlist_item (
    id       bigserial PRIMARY KEY,
    symbol   varchar(20)  NOT NULL UNIQUE,
    name     varchar(100) NOT NULL,
    added_at timestamptz  NOT NULL
);

COMMENT ON TABLE watchlist_item IS '관심종목';
COMMENT ON COLUMN watchlist_item.id IS '식별자';
COMMENT ON COLUMN watchlist_item.symbol IS '종목 코드 (국내 6자리)';
COMMENT ON COLUMN watchlist_item.name IS '종목명';
COMMENT ON COLUMN watchlist_item.added_at IS '추가한 시각';

CREATE TABLE daily_price (
    id          bigserial PRIMARY KEY,
    symbol      varchar(20)    NOT NULL,
    trade_date  date           NOT NULL,
    close_price numeric(20, 4) NOT NULL,
    UNIQUE (symbol, trade_date)
);

COMMENT ON TABLE daily_price IS '종목 일별 종가';
COMMENT ON COLUMN daily_price.id IS '식별자';
COMMENT ON COLUMN daily_price.symbol IS '종목 코드 (국내 6자리)';
COMMENT ON COLUMN daily_price.trade_date IS '거래일';
COMMENT ON COLUMN daily_price.close_price IS '종가 (원, 수정주가)';

CREATE TABLE investment_principles (
    id         bigint      PRIMARY KEY CHECK (id = 1),
    content    text        NOT NULL,
    updated_at timestamptz NOT NULL
);

COMMENT ON TABLE investment_principles IS '투자원칙 (한 행)';
COMMENT ON COLUMN investment_principles.id IS '식별자 (항상 1)';
COMMENT ON COLUMN investment_principles.content IS '본문';
COMMENT ON COLUMN investment_principles.updated_at IS '갱신 시각';
