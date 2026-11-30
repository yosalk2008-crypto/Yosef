-- Gipfelsturm and Fernweh count for the leaderboard (user's wish, 30.11.2026).
alter table public.scores drop constraint scores_game_check;
alter table public.scores add constraint scores_game_check check (game = any (array[
  'laenderjagd', 'massstab', 'viererbande', 'hoeher-tiefer', 'spitzenplatz', 'farbecht', 'grenzgang', 'zeitreise',
  'spurensuche', 'tiefgang', 'gipfelsturm', 'fernweh'
]));
