-- iam_packages + iam_tags + iam_organ_paths
BEGIN;
DELETE FROM iam_packages;
DELETE FROM iam_tags;
DELETE FROM iam_organ_paths;
INSERT INTO iam_packages (name, description, title, created_at, updated_at) VALUES ('EXMlosj07z63gdPL3IM1', NULL, 'آزمون نهایی خرداد ۱۴۰۳', NOW(), NOW());
INSERT INTO iam_tags (name, title, description, created_at, updated_at) VALUES ('YEAR1403', 'سال تحصیلی ۱۴۰۳', NULL, NOW(), NOW());
INSERT INTO iam_tags (name, title, description, created_at, updated_at) VALUES ('YEAR1404', 'سال تحصیلی ۱۴۰۴', NULL, NOW(), NOW());
INSERT INTO iam_organ_paths (path, title, created_at, updated_at) VALUES ('IR2O2O(3)', 'تمام اداره کل های آ.پ', NOW(), NOW());
INSERT INTO iam_organ_paths (path, title, created_at, updated_at) VALUES ('IR2O2O(4)', 'تمام مناطق آ.پ', NOW(), NOW());
INSERT INTO iam_organ_paths (path, title, created_at, updated_at) VALUES ('IR2O2O(5)', 'تمام مدارس', NOW(), NOW());
INSERT INTO iam_organ_paths (path, title, created_at, updated_at) VALUES ('IR2O2O8O(5)', 'تمام مدارس تهران', NOW(), NOW());
COMMIT;
