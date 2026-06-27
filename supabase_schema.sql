-- ============================================================
-- SCHEMA CLÍNICA VIVANCO — SUPABASE
-- Pega TODO este contenido en: Supabase → SQL Editor → Run
-- ============================================================

-- PASO 1: Eliminar todo lo anterior (con CASCADE para dependencias)
drop table if exists chat_messages    cascade;
drop table if exists notifications    cascade;
drop table if exists clinical_records cascade;
drop table if exists appointments     cascade;
drop table if exists branches         cascade;
drop table if exists users            cascade;

-- También eliminar si existen tablas en español de versiones anteriores
drop table if exists mensajes         cascade;
drop table if exists notificaciones   cascade;
drop table if exists fichas_clinicas  cascade;
drop table if exists citas            cascade;
drop table if exists sedes            cascade;
drop table if exists usuarios         cascade;

-- PASO 2: Crear tablas limpias

create table users (
  dni        text primary key,
  name       text not null,
  role       text not null check (role in ('admin', 'doctor', 'patient')),
  email      text,
  phone      text,
  speciality text,
  branch_id  text,
  status     text,
  password   text
);

create table branches (
  id            text primary key,
  name          text not null,
  address       text,
  phone         text,
  map_lat       double precision,
  map_lng       double precision,
  status        text default 'normal',
  patient_count integer default 0,
  delay_minutes integer default 0
);

create table appointments (
  id                text primary key,
  patient_dni       text,
  patient_name      text,
  doctor_dni        text,
  doctor_name       text,
  branch_id         text,
  date              text,
  original_time     text,
  scheduled_time    text,
  status            text,
  delay_minutes     integer default 0,
  priority          text default 'normal',
  reason            text,
  notes             text,
  vitals_registered boolean default false
);

create table clinical_records (
  id            text primary key,
  date          text,
  patient_dni   text,
  doctor_dni    text,
  doctor_name   text,
  diagnosis     text,
  treatment     text,
  notes         text,
  vitals_bp     text,
  vitals_hr     text,
  vitals_temp   text,
  vitals_weight text
);

create table notifications (
  id         text primary key,
  type       text,
  title      text,
  body       text,
  timestamp  text,
  target_dni text,
  read       boolean default false
);

create table chat_messages (
  id        text primary key,
  from_dni  text,
  to_dni    text,
  text      text,
  timestamp text,
  is_ai     boolean default false
);

-- PASO 3: Deshabilitar RLS (Row Level Security) en todas las tablas
alter table users             disable row level security;
alter table branches          disable row level security;
alter table appointments      disable row level security;
alter table clinical_records  disable row level security;
alter table notifications     disable row level security;
alter table chat_messages     disable row level security;

-- FIN — Ahora reinicia el servidor con: npm run dev
