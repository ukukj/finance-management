ALTER TABLE holding ADD COLUMN registered_on date;
UPDATE holding SET registered_on = CURRENT_DATE;
ALTER TABLE holding ALTER COLUMN registered_on SET NOT NULL;

COMMENT ON COLUMN holding.registered_on IS '앱에 등록한 날';
