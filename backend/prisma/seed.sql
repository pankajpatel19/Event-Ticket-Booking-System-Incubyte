INSERT INTO events (
  id,
  event_code,
  name,
  venue,
  category,
  starts_at,
  ticket_price,
  seats_available,
  deleted_at,
  created_at,
  updated_at
)
VALUES
  (
    gen_random_uuid(),
    'DEMO-MUSIC-001',
    'After Hours Jazz',
    'The Green Room',
    'Music',
    '2027-01-23T20:00:00Z',
    35.00,
    120,
    NULL,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'DEMO-COMEDY-001',
    'Laughing Matters',
    'Brickhouse Theatre',
    'Comedy',
    '2027-02-05T19:30:00Z',
    28.50,
    85,
    NULL,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'DEMO-WORKSHOP-001',
    'Clay & Coffee',
    'Studio 14',
    'Workshop',
    '2027-02-14T10:00:00Z',
    42.00,
    24,
    NULL,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'DEMO-THEATRE-001',
    'A Midsummer Evening',
    'Riverside Playhouse',
    'Theatre',
    '2027-03-20T18:00:00Z',
    55.00,
    160,
    NULL,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'DEMO-FOOD-001',
    'Taste of the City',
    'Market Hall',
    'Food & Drink',
    '2027-04-18T12:30:00Z',
    65.00,
    70,
    NULL,
    NOW(),
    NOW()
  )
ON CONFLICT (event_code) DO NOTHING;
