--
-- PostgreSQL database dump
--

\restrict SwiXS1AmbZAWkjrMWQPYFfJxt6K85bCnXGfPyl0WB3XuPJNUojWVNfV7UjlcIcW

-- Dumped from database version 16.14 (Homebrew)
-- Dumped by pg_dump version 16.14 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: internship; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA internship;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_config; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.app_config (
    config_key text NOT NULL,
    config_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: major_internship_catalog; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.major_internship_catalog (
    sida_major_id text NOT NULL,
    professional_group_key text NOT NULL,
    professional_group_label text DEFAULT ''::text NOT NULL,
    occupational_field_key text NOT NULL,
    occupational_field_label text DEFAULT ''::text NOT NULL,
    major_title text DEFAULT ''::text NOT NULL,
    internship_hours integer NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: permit_request_events; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.permit_request_events (
    id bigint NOT NULL,
    instance_id text NOT NULL,
    event_type text NOT NULL,
    from_node text,
    to_node text,
    actor_user_id text,
    actor_role text,
    comment text,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: permit_request_events_id_seq; Type: SEQUENCE; Schema: internship; Owner: -
--

CREATE SEQUENCE internship.permit_request_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permit_request_events_id_seq; Type: SEQUENCE OWNED BY; Schema: internship; Owner: -
--

ALTER SEQUENCE internship.permit_request_events_id_seq OWNED BY internship.permit_request_events.id;


--
-- Name: permit_requests; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.permit_requests (
    instance_id text NOT NULL,
    flow_key text NOT NULL,
    flow_version integer,
    subject_type text,
    subject_id text,
    case_id uuid,
    item_id text,
    manager_user_id text,
    school text DEFAULT ''::text NOT NULL,
    region text DEFAULT ''::text NOT NULL,
    province text DEFAULT ''::text NOT NULL,
    period_type text,
    location_scope text,
    course_route text,
    status text DEFAULT 'IN_PROGRESS'::text NOT NULL,
    current_node text,
    form_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    submitted_at timestamp without time zone,
    region_decision text,
    region_comment text,
    region_reviewer_user_id text,
    region_decided_at timestamp without time zone,
    province_decision text,
    province_comment text,
    province_reviewer_user_id text,
    province_decided_at timestamp without time zone,
    hq_decision text,
    hq_comment text,
    hq_reviewer_user_id text,
    hq_decided_at timestamp without time zone,
    tracking_code text,
    issued_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: permit_verification_logs; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.permit_verification_logs (
    id bigint NOT NULL,
    verifier_user_id text NOT NULL,
    verifier_role_scope text DEFAULT ''::text NOT NULL,
    query_type text DEFAULT 'manual'::text NOT NULL,
    permit_number text,
    qr_payload text,
    result_status text NOT NULL,
    resolved_instance_id text,
    resolved_case_id uuid,
    resolved_item_id text,
    resolved_school_local_id text,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: permit_verification_logs_id_seq; Type: SEQUENCE; Schema: internship; Owner: -
--

CREATE SEQUENCE internship.permit_verification_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permit_verification_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: internship; Owner: -
--

ALTER SEQUENCE internship.permit_verification_logs_id_seq OWNED BY internship.permit_verification_logs.id;


--
-- Name: sida_majors; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.sida_majors (
    id text NOT NULL,
    title text NOT NULL,
    branch text,
    branch_type_id integer,
    group_id integer,
    field_type_id integer,
    stage_type_id integer,
    official_major_id text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: timing_permission_cases; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.timing_permission_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    case_title text DEFAULT ''::text NOT NULL,
    case_description text DEFAULT ''::text NOT NULL,
    manager_id text NOT NULL,
    manager_name text DEFAULT ''::text NOT NULL,
    school text DEFAULT ''::text NOT NULL,
    region text DEFAULT ''::text NOT NULL,
    province text DEFAULT ''::text NOT NULL,
    academic_year text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    flow_key text,
    flow_instance_id text,
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: timing_permission_history; Type: TABLE; Schema: internship; Owner: -
--

CREATE TABLE internship.timing_permission_history (
    id bigint NOT NULL,
    case_id uuid NOT NULL,
    item_id text,
    actor_id text DEFAULT ''::text NOT NULL,
    actor_role text DEFAULT ''::text NOT NULL,
    action text NOT NULL,
    stage integer,
    comment text DEFAULT ''::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: timing_permission_history_id_seq; Type: SEQUENCE; Schema: internship; Owner: -
--

CREATE SEQUENCE internship.timing_permission_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: timing_permission_history_id_seq; Type: SEQUENCE OWNED BY; Schema: internship; Owner: -
--

ALTER SEQUENCE internship.timing_permission_history_id_seq OWNED BY internship.timing_permission_history.id;


--
-- Name: permit_request_events id; Type: DEFAULT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.permit_request_events ALTER COLUMN id SET DEFAULT nextval('internship.permit_request_events_id_seq'::regclass);


--
-- Name: permit_verification_logs id; Type: DEFAULT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.permit_verification_logs ALTER COLUMN id SET DEFAULT nextval('internship.permit_verification_logs_id_seq'::regclass);


--
-- Name: timing_permission_history id; Type: DEFAULT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.timing_permission_history ALTER COLUMN id SET DEFAULT nextval('internship.timing_permission_history_id_seq'::regclass);


--
-- Name: app_config app_config_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.app_config
    ADD CONSTRAINT app_config_pkey PRIMARY KEY (config_key);


--
-- Name: major_internship_catalog major_internship_catalog_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.major_internship_catalog
    ADD CONSTRAINT major_internship_catalog_pkey PRIMARY KEY (sida_major_id);


--
-- Name: permit_request_events permit_request_events_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.permit_request_events
    ADD CONSTRAINT permit_request_events_pkey PRIMARY KEY (id);


--
-- Name: permit_requests permit_requests_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.permit_requests
    ADD CONSTRAINT permit_requests_pkey PRIMARY KEY (instance_id);


--
-- Name: permit_verification_logs permit_verification_logs_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.permit_verification_logs
    ADD CONSTRAINT permit_verification_logs_pkey PRIMARY KEY (id);


--
-- Name: sida_majors sida_majors_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.sida_majors
    ADD CONSTRAINT sida_majors_pkey PRIMARY KEY (id);


--
-- Name: timing_permission_cases timing_permission_cases_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.timing_permission_cases
    ADD CONSTRAINT timing_permission_cases_pkey PRIMARY KEY (id);


--
-- Name: timing_permission_history timing_permission_history_pkey; Type: CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.timing_permission_history
    ADD CONSTRAINT timing_permission_history_pkey PRIMARY KEY (id);


--
-- Name: idx_mic_field_key; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_mic_field_key ON internship.major_internship_catalog USING btree (occupational_field_key);


--
-- Name: idx_mic_group_field; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_mic_group_field ON internship.major_internship_catalog USING btree (professional_group_key, occupational_field_key);


--
-- Name: idx_mic_group_key; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_mic_group_key ON internship.major_internship_catalog USING btree (professional_group_key);


--
-- Name: idx_pr_case; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pr_case ON internship.permit_requests USING btree (case_id);


--
-- Name: idx_pr_node; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pr_node ON internship.permit_requests USING btree (current_node);


--
-- Name: idx_pr_scope; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pr_scope ON internship.permit_requests USING btree (province, region);


--
-- Name: idx_pr_status; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pr_status ON internship.permit_requests USING btree (status);


--
-- Name: idx_pr_subject; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pr_subject ON internship.permit_requests USING btree (subject_type, subject_id);


--
-- Name: idx_pre_instance; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pre_instance ON internship.permit_request_events USING btree (instance_id);


--
-- Name: idx_pvl_permit; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pvl_permit ON internship.permit_verification_logs USING btree (permit_number);


--
-- Name: idx_pvl_verifier; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_pvl_verifier ON internship.permit_verification_logs USING btree (verifier_user_id, created_at DESC);


--
-- Name: idx_sida_majors_stage; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_sida_majors_stage ON internship.sida_majors USING btree (stage_type_id);


--
-- Name: idx_tpc_manager; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_tpc_manager ON internship.timing_permission_cases USING btree (manager_id);


--
-- Name: idx_tpc_scope; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_tpc_scope ON internship.timing_permission_cases USING btree (province, region);


--
-- Name: idx_tpc_status; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_tpc_status ON internship.timing_permission_cases USING btree (status);


--
-- Name: idx_tph_case; Type: INDEX; Schema: internship; Owner: -
--

CREATE INDEX idx_tph_case ON internship.timing_permission_history USING btree (case_id);


--
-- Name: timing_permission_history timing_permission_history_case_id_fkey; Type: FK CONSTRAINT; Schema: internship; Owner: -
--

ALTER TABLE ONLY internship.timing_permission_history
    ADD CONSTRAINT timing_permission_history_case_id_fkey FOREIGN KEY (case_id) REFERENCES internship.timing_permission_cases(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict SwiXS1AmbZAWkjrMWQPYFfJxt6K85bCnXGfPyl0WB3XuPJNUojWVNfV7UjlcIcW

