-- 009_seed_sdg_tags.sql
-- Seed all 17 UN Sustainable Development Goals into lookup_tags.
-- Idempotent: relies on UNIQUE KEY uq_lookup_tag (tag_type, code).
-- Existing rows keep their ids and labels; INSERT IGNORE never overwrites.
-- NOTE: intentionally does NOT touch is_active — admin deactivations are preserved.

INSERT IGNORE INTO lookup_tags (tag_type, code, label, is_active) VALUES
    ('SDG', 'SDG 1',  'No Poverty',                              TRUE),
    ('SDG', 'SDG 2',  'Zero Hunger',                             TRUE),
    ('SDG', 'SDG 3',  'Good Health and Well-Being',              TRUE),
    ('SDG', 'SDG 4',  'Quality Education',                       TRUE),
    ('SDG', 'SDG 5',  'Gender Equality',                         TRUE),
    ('SDG', 'SDG 6',  'Clean Water and Sanitation',              TRUE),
    ('SDG', 'SDG 7',  'Affordable and Clean Energy',             TRUE),
    ('SDG', 'SDG 8',  'Decent Work and Economic Growth',         TRUE),
    ('SDG', 'SDG 9',  'Industry Innovation and Infrastructure',  TRUE),
    ('SDG', 'SDG 10', 'Reduced Inequalities',                    TRUE),
    ('SDG', 'SDG 11', 'Sustainable Cities & Communities',        TRUE),
    ('SDG', 'SDG 12', 'Responsible Consumption and Production',  TRUE),
    ('SDG', 'SDG 13', 'Climate Action',                         TRUE),
    ('SDG', 'SDG 14', 'Life Below Water',                        TRUE),
    ('SDG', 'SDG 15', 'Life on Land',                            TRUE),
    ('SDG', 'SDG 16', 'Peace Justice and Strong Institutions',   TRUE),
    ('SDG', 'SDG 17', 'Partnerships for the Goals',              TRUE);
