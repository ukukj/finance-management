CREATE TABLE distribution_announcement (
    id            bigserial PRIMARY KEY,
    symbol        varchar(20)    NOT NULL,
    record_date   date           NOT NULL,
    pay_date      date           NOT NULL,
    per_share     numeric(20, 6) NOT NULL,
    source        varchar(10)    NOT NULL,
    first_seen_at timestamptz    NOT NULL,
    updated_at    timestamptz    NOT NULL,
    UNIQUE (symbol, record_date)
);

COMMENT ON TABLE distribution_announcement IS '운용사가 발표한 ETF 분배금';
COMMENT ON COLUMN distribution_announcement.id IS '식별자';
COMMENT ON COLUMN distribution_announcement.symbol IS '종목 코드 (국내 6자리)';
COMMENT ON COLUMN distribution_announcement.record_date IS '지급기준일';
COMMENT ON COLUMN distribution_announcement.pay_date IS '지급일';
COMMENT ON COLUMN distribution_announcement.per_share IS '1주당 분배금 (원, 세전)';
COMMENT ON COLUMN distribution_announcement.source IS '가져온 곳 (KODEX 삼성자산운용, TIGER 미래에셋자산운용)';
COMMENT ON COLUMN distribution_announcement.first_seen_at IS '처음 가져온 시각';
COMMENT ON COLUMN distribution_announcement.updated_at IS '갱신 시각';
