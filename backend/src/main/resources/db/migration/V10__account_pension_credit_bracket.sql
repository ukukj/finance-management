ALTER TABLE account ADD COLUMN pension_credit_bracket varchar(20);

COMMENT ON COLUMN account.pension_credit_bracket IS '연금저축 세액공제율 구간 (LOW_INCOME 총급여 기준 이하, HIGH_INCOME 초과)';
