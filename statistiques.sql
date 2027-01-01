-- Statistiques de l'écran d'admin : une ligne par partie lancée.
-- À coller une seule fois dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans perdre de données.
-- Aucune donnée personnelle : ni pseudo, ni code de salle, ni identifiant de téléphone.
-- La clé du jeu est publique : elle ne peut ni lire ni changer la table, seulement appeler les deux fonctions.

create table if not exists public.parties_lancees (
  partie     text primary key check (char_length(partie) between 8 and 40),   -- tirés au hasard à chaque
  salle      text not null    check (char_length(salle)  between 8 and 40),   -- ouverture de salle et à chaque partie
  jeu        text not null    check (jeu ~ '^[a-z0-9]{1,30}$'),
  nom        text not null    check (char_length(nom) between 1 and 40),
  joueurs    smallint not null check (joueurs between 1 and 16),
  lancee_le  timestamptz not null default now()
);
create index if not exists parties_lancees_date on public.parties_lancees (lancee_le);

alter table public.parties_lancees enable row level security;      -- sans règle : tout accès direct est refusé
revoke all on public.parties_lancees from public, anon, authenticated;

-- appelée par le téléphone de l'hôte au départ d'une partie ; un renvoi du même message ne compte pas deux fois
create or replace function public.compter_partie(p_partie text, p_salle text, p_jeu text, p_nom text, p_joueurs int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- garde-fou : au-delà de 120 parties par minute, ce n'est plus le jeu
  if (select count(*) from public.parties_lancees where lancee_le > now() - interval '1 minute') >= 120 then return; end if;
  insert into public.parties_lancees (partie, salle, jeu, nom, joueurs)
  values (p_partie, p_salle, p_jeu, p_nom, p_joueurs)
  on conflict (partie) do nothing;
end $$;

-- totaux pour admin.html. Joueurs : le plus grand nombre de joueurs de chaque salle, pour qu'un groupe
-- qui enchaîne dix parties ne soit compté qu'une fois.
create or replace function public.statistiques()
returns jsonb language sql stable security definer set search_path = '' as $$
  with minuit as (
    select date_trunc('day', now() at time zone 'Europe/Paris') as j
  ), periodes (ordre, periode, debut) as (
    select 1, 'jour',    j at time zone 'Europe/Paris' from minuit
    union all select 2, 'semaine', (j - interval '6 days')  at time zone 'Europe/Paris' from minuit
    union all select 3, 'mois',    (j - interval '29 days') at time zone 'Europe/Paris' from minuit
    union all select 4, 'total',   '-infinity'::timestamptz
  ), choix as (
    select p.periode, l.* from periodes p join public.parties_lancees l on l.lancee_le >= p.debut
  ), salles as (
    select periode, salle, max(joueurs) as joueurs from choix group by periode, salle
  ), jeux_salles as (
    select periode, jeu, salle, count(*) as parties, max(joueurs) as joueurs from choix group by periode, jeu, salle
  ), noms as (       -- un jeu renommé garde son historique, sous son dernier nom
    select distinct on (jeu) jeu, nom from public.parties_lancees order by jeu, lancee_le desc
  ), jeux as (
    select s.periode, n.nom, sum(s.parties) as parties, sum(s.joueurs) as joueurs
    from jeux_salles s join noms n using (jeu) group by s.periode, s.jeu, n.nom
  )
  select jsonb_build_object(
    'debut', (select min(lancee_le) from public.parties_lancees),
    'periodes', (select jsonb_object_agg(p.periode, jsonb_build_object(
      'parties', (select count(*) from choix c where c.periode = p.periode),
      'salles',  (select count(*) from salles s where s.periode = p.periode),
      'joueurs', (select coalesce(sum(s.joueurs), 0) from salles s where s.periode = p.periode),
      'jeux',    (select coalesce(jsonb_agg(jsonb_build_object('nom', x.nom, 'parties', x.parties, 'joueurs', x.joueurs)
                    order by x.parties desc, x.nom), '[]'::jsonb) from jeux x where x.periode = p.periode)
    )) from periodes p))
$$;

revoke all on function public.compter_partie(text, text, text, text, int) from public, authenticated;
revoke all on function public.statistiques() from public, authenticated;
grant execute on function public.compter_partie(text, text, text, text, int) to anon;
grant execute on function public.statistiques() to anon;
notify pgrst, 'reload schema';
