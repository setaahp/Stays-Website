--
-- PostgreSQL database dump
--

\restrict 9NAPOgViBaygViBSViNdxuI31f0QPWuMDfVVE7rnRAg5sTe3EpcFLZd7fuB8A3e

-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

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
-- Name: stays; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA stays;


ALTER SCHEMA stays OWNER TO postgres;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: booking_locks; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.booking_locks (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    guest_id integer NOT NULL,
    check_in date NOT NULL,
    check_out date NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT booking_locks_dates_chk CHECK ((check_out > check_in))
);


ALTER TABLE stays.booking_locks OWNER TO postgres;

--
-- Name: booking_locks_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.booking_locks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.booking_locks_id_seq OWNER TO postgres;

--
-- Name: booking_locks_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.booking_locks_id_seq OWNED BY stays.booking_locks.id;


--
-- Name: bookings; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.bookings (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    guest_id integer NOT NULL,
    check_in date NOT NULL,
    check_out date NOT NULL,
    guests integer DEFAULT 1 NOT NULL,
    nights integer NOT NULL,
    nightly_price integer NOT NULL,
    cleaning_fee integer DEFAULT 0 NOT NULL,
    service_fee integer DEFAULT 0 NOT NULL,
    total_price integer NOT NULL,
    status character varying(40) DEFAULT 'confirmed'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    session_id integer,
    booking_kind character varying(20) DEFAULT 'stay'::character varying NOT NULL,
    service_address text,
    service_type text,
    qr_token character varying(64),
    message_to_host text DEFAULT ''::text NOT NULL,
    checkout_reminder_sent_at timestamp with time zone,
    review_reminder_sent_at timestamp with time zone,
    booking_mode character varying(32),
    approval_deadline timestamp with time zone,
    payment_deadline timestamp with time zone,
    cancelled_by character varying(16),
    amends_booking_id integer,
    change_kind character varying(32),
    decline_reason character varying(64),
    decline_note text,
    booking_source character varying(32) DEFAULT 'direct'::character varying NOT NULL,
    host_responded_at timestamp with time zone,
    CONSTRAINT bookings_cancelled_by_chk CHECK (((cancelled_by IS NULL) OR ((cancelled_by)::text = ANY ((ARRAY['guest'::character varying, 'host'::character varying, 'system'::character varying])::text[])))),
    CONSTRAINT bookings_dates_chk CHECK ((check_out > check_in)),
    CONSTRAINT bookings_guests_pos_chk CHECK ((guests > 0)),
    CONSTRAINT bookings_kind_chk CHECK (((booking_kind)::text = ANY ((ARRAY['stay'::character varying, 'experience'::character varying, 'service'::character varying])::text[]))),
    CONSTRAINT bookings_mode_chk CHECK (((booking_mode IS NULL) OR ((booking_mode)::text = ANY ((ARRAY['instant_book'::character varying, 'request_to_book'::character varying])::text[])))),
    CONSTRAINT bookings_money_nonneg_chk CHECK (((nights >= 0) AND (nightly_price >= 0) AND (cleaning_fee >= 0) AND (service_fee >= 0) AND (total_price >= 0))),
    CONSTRAINT bookings_status_fsm_chk CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'request_submitted'::character varying, 'waiting_for_host_approval'::character varying, 'waiting_for_payment'::character varying, 'confirmed'::character varying, 'checked_in'::character varying, 'checked_out'::character varying, 'completed'::character varying, 'cancelled_by_guest'::character varying, 'cancelled_by_host'::character varying, 'declined_by_host'::character varying, 'expired_approval'::character varying, 'expired_payment'::character varying, 'refunded'::character varying])::text[])))
);


ALTER TABLE stays.bookings OWNER TO postgres;

--
-- Name: bookings_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.bookings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.bookings_id_seq OWNER TO postgres;

--
-- Name: bookings_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.bookings_id_seq OWNED BY stays.bookings.id;


--
-- Name: cohost_invites; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.cohost_invites (
    id integer NOT NULL,
    host_id integer NOT NULL,
    email character varying(255) NOT NULL,
    role character varying(40) NOT NULL,
    status character varying(40) DEFAULT 'sent'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    listing_id integer NOT NULL,
    invitee_user_id integer,
    token character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT cohost_invites_role_chk CHECK (((role)::text = ANY ((ARRAY['calendar'::character varying, 'messages'::character varying])::text[]))),
    CONSTRAINT cohost_invites_status_chk CHECK (((status)::text = ANY ((ARRAY['sent'::character varying, 'pending'::character varying, 'accepted'::character varying, 'expired'::character varying, 'cancelled'::character varying])::text[])))
);


ALTER TABLE stays.cohost_invites OWNER TO postgres;

--
-- Name: cohost_invites_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.cohost_invites_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.cohost_invites_id_seq OWNER TO postgres;

--
-- Name: cohost_invites_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.cohost_invites_id_seq OWNED BY stays.cohost_invites.id;


--
-- Name: flow_process_registry; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.flow_process_registry (
    flow_instance_id uuid NOT NULL,
    flow_key character varying(120) NOT NULL,
    flow_version integer DEFAULT 1 NOT NULL,
    subject_type character varying(60) NOT NULL,
    subject_id character varying(120) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.flow_process_registry OWNER TO postgres;

--
-- Name: gift_cards; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.gift_cards (
    id integer NOT NULL,
    user_id integer,
    code character varying(40) NOT NULL,
    amount integer NOT NULL,
    demo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.gift_cards OWNER TO postgres;

--
-- Name: gift_cards_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.gift_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.gift_cards_id_seq OWNER TO postgres;

--
-- Name: gift_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.gift_cards_id_seq OWNED BY stays.gift_cards.id;


--
-- Name: guest_reviews; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.guest_reviews (
    id integer NOT NULL,
    booking_id integer NOT NULL,
    listing_id integer NOT NULL,
    host_id integer NOT NULL,
    guest_id integer NOT NULL,
    rating smallint NOT NULL,
    categories jsonb DEFAULT '{}'::jsonb NOT NULL,
    comment text DEFAULT ''::text NOT NULL,
    moderation_status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    moderation_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    revealed_at timestamp with time zone,
    CONSTRAINT guest_reviews_moderation_chk CHECK (((moderation_status)::text = ANY ((ARRAY['pending'::character varying, 'published'::character varying, 'hidden'::character varying, 'flagged'::character varying])::text[]))),
    CONSTRAINT guest_reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


ALTER TABLE stays.guest_reviews OWNER TO postgres;

--
-- Name: guest_reviews_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.guest_reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.guest_reviews_id_seq OWNER TO postgres;

--
-- Name: guest_reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.guest_reviews_id_seq OWNED BY stays.guest_reviews.id;


--
-- Name: listing_calendar_days; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.listing_calendar_days (
    id bigint NOT NULL,
    listing_id integer NOT NULL,
    day date NOT NULL,
    availability character varying(20) DEFAULT 'available'::character varying NOT NULL,
    price_override integer,
    instant_book_eligible boolean DEFAULT false NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT listing_calendar_days_availability_chk CHECK (((availability)::text = ANY ((ARRAY['available'::character varying, 'blocked_manual'::character varying, 'blocked_ical'::character varying])::text[]))),
    CONSTRAINT listing_calendar_days_price_chk CHECK (((price_override IS NULL) OR (price_override >= 0)))
);


ALTER TABLE stays.listing_calendar_days OWNER TO postgres;

--
-- Name: listing_calendar_days_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.listing_calendar_days_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.listing_calendar_days_id_seq OWNER TO postgres;

--
-- Name: listing_calendar_days_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.listing_calendar_days_id_seq OWNED BY stays.listing_calendar_days.id;


--
-- Name: listing_members; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.listing_members (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    user_id integer NOT NULL,
    role character varying(40) NOT NULL,
    permissions jsonb DEFAULT '{}'::jsonb NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_from_invite_id integer,
    CONSTRAINT listing_members_role_chk CHECK (((role)::text = ANY ((ARRAY['owner'::character varying, 'calendar'::character varying, 'messages'::character varying])::text[])))
);


ALTER TABLE stays.listing_members OWNER TO postgres;

--
-- Name: listing_members_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.listing_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.listing_members_id_seq OWNER TO postgres;

--
-- Name: listing_members_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.listing_members_id_seq OWNED BY stays.listing_members.id;


--
-- Name: listing_sessions; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.listing_sessions (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    capacity integer NOT NULL,
    spots_booked integer DEFAULT 0 NOT NULL,
    label character varying(200) DEFAULT ''::character varying NOT NULL,
    status character varying(20) DEFAULT 'open'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT listing_sessions_capacity_chk CHECK (((capacity > 0) AND (spots_booked >= 0) AND (spots_booked <= capacity))),
    CONSTRAINT listing_sessions_time_chk CHECK ((ends_at > starts_at))
);


ALTER TABLE stays.listing_sessions OWNER TO postgres;

--
-- Name: listing_sessions_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.listing_sessions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.listing_sessions_id_seq OWNER TO postgres;

--
-- Name: listing_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.listing_sessions_id_seq OWNED BY stays.listing_sessions.id;


--
-- Name: listing_views; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.listing_views (
    id bigint NOT NULL,
    listing_id integer NOT NULL,
    viewer_id integer,
    source character varying(32) DEFAULT 'direct'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.listing_views OWNER TO postgres;

--
-- Name: listing_views_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.listing_views_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.listing_views_id_seq OWNER TO postgres;

--
-- Name: listing_views_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.listing_views_id_seq OWNED BY stays.listing_views.id;


--
-- Name: listings; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.listings (
    id integer NOT NULL,
    host_id integer NOT NULL,
    title character varying(500) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    property_type character varying(80) DEFAULT 'apartment'::character varying NOT NULL,
    room_type character varying(80) DEFAULT 'entire_place'::character varying NOT NULL,
    city character varying(120) NOT NULL,
    country character varying(120) DEFAULT 'Iran'::character varying NOT NULL,
    address text,
    latitude double precision,
    longitude double precision,
    price_per_night integer NOT NULL,
    cleaning_fee integer DEFAULT 0 NOT NULL,
    max_guests integer DEFAULT 2 NOT NULL,
    bedrooms integer DEFAULT 1 NOT NULL,
    beds integer DEFAULT 1 NOT NULL,
    baths integer DEFAULT 1 NOT NULL,
    amenities jsonb DEFAULT '[]'::jsonb NOT NULL,
    photos jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    listing_status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    instant_book boolean DEFAULT false NOT NULL,
    instant_book_selective boolean DEFAULT false NOT NULL,
    cancellation_policy character varying(20) DEFAULT 'moderate'::character varying NOT NULL,
    available_from date,
    offering_type character varying(40) DEFAULT 'home'::character varying NOT NULL,
    pricing_model character varying(20) DEFAULT 'per_night'::character varying NOT NULL,
    service_area jsonb DEFAULT '{}'::jsonb NOT NULL,
    service_types jsonb DEFAULT '[]'::jsonb NOT NULL,
    duration_minutes integer,
    offering_profile jsonb DEFAULT '{}'::jsonb NOT NULL,
    minimum_stay integer,
    maximum_stay integer,
    advance_notice_days integer,
    allow_same_day_booking boolean,
    booking_window_days integer,
    weekend_price integer,
    smart_pricing boolean DEFAULT false NOT NULL,
    smart_pricing_min integer,
    smart_pricing_max integer,
    preparation_time_days integer,
    ical_import_url text,
    ical_export_token character varying(64),
    ical_last_synced_at timestamp with time zone,
    pricing_discounts jsonb,
    require_verified_guest boolean DEFAULT false NOT NULL,
    check_in_time time without time zone DEFAULT '15:00:00'::time without time zone NOT NULL,
    check_out_time time without time zone DEFAULT '11:00:00'::time without time zone NOT NULL,
    access_instructions text DEFAULT ''::text NOT NULL,
    avg_rating numeric(3,2) DEFAULT 0 NOT NULL,
    review_count integer DEFAULT 0 NOT NULL,
    category_averages jsonb DEFAULT '{}'::jsonb NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT listings_cancellation_policy_chk CHECK (((cancellation_policy)::text = ANY ((ARRAY['flexible'::character varying, 'moderate'::character varying, 'strict'::character varying])::text[]))),
    CONSTRAINT listings_listing_status_chk CHECK (((listing_status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'deleted'::character varying])::text[]))),
    CONSTRAINT listings_offering_type_chk CHECK (((offering_type)::text = ANY ((ARRAY['home'::character varying, 'experience'::character varying, 'service'::character varying])::text[]))),
    CONSTRAINT listings_price_nonneg_chk CHECK (((price_per_night >= 0) AND (cleaning_fee >= 0))),
    CONSTRAINT listings_pricing_model_chk CHECK (((pricing_model)::text = ANY ((ARRAY['per_night'::character varying, 'per_person'::character varying, 'flat_session'::character varying, 'per_session'::character varying, 'fixed'::character varying])::text[]))),
    CONSTRAINT listings_stay_bounds_chk CHECK (((minimum_stay IS NULL) OR (maximum_stay IS NULL) OR (maximum_stay >= minimum_stay)))
);


ALTER TABLE stays.listings OWNER TO postgres;

--
-- Name: listings_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.listings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.listings_id_seq OWNER TO postgres;

--
-- Name: listings_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.listings_id_seq OWNED BY stays.listings.id;


--
-- Name: message_typing; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.message_typing (
    listing_id integer NOT NULL,
    user_id integer NOT NULL,
    peer_id integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.message_typing OWNER TO postgres;

--
-- Name: messages; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.messages (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    sender_id integer NOT NULL,
    recipient_id integer NOT NULL,
    body text NOT NULL,
    moderated boolean DEFAULT true NOT NULL,
    blocked_reason text,
    booking_confirmed boolean DEFAULT false NOT NULL,
    message_kind character varying(20) DEFAULT 'user'::character varying NOT NULL,
    system_code character varying(64),
    attachment_url text,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.messages OWNER TO postgres;

--
-- Name: messages_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.messages_id_seq OWNER TO postgres;

--
-- Name: messages_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.messages_id_seq OWNED BY stays.messages.id;


--
-- Name: notifications; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.notifications (
    id integer NOT NULL,
    user_id integer NOT NULL,
    type character varying(40) NOT NULL,
    title character varying(200) NOT NULL,
    body text DEFAULT ''::text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.notifications OWNER TO postgres;

--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.notifications_id_seq OWNER TO postgres;

--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.notifications_id_seq OWNED BY stays.notifications.id;


--
-- Name: payments; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.payments (
    id bigint NOT NULL,
    booking_id integer NOT NULL,
    provider character varying(32) DEFAULT 'stripe'::character varying NOT NULL,
    provider_payment_id character varying(255),
    amount integer NOT NULL,
    currency character(3) DEFAULT 'IRR'::bpchar NOT NULL,
    status character varying(32) NOT NULL,
    captured_at timestamp with time zone,
    failed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    raw_status character varying(64),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT payments_amount_check CHECK ((amount > 0)),
    CONSTRAINT payments_status_chk CHECK (((status)::text = ANY ((ARRAY['requires_payment'::character varying, 'authorized'::character varying, 'succeeded'::character varying, 'cancelled'::character varying, 'failed'::character varying])::text[])))
);


ALTER TABLE stays.payments OWNER TO postgres;

--
-- Name: payments_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.payments_id_seq OWNER TO postgres;

--
-- Name: payments_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.payments_id_seq OWNED BY stays.payments.id;


--
-- Name: payouts; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.payouts (
    id integer NOT NULL,
    host_id integer NOT NULL,
    amount integer NOT NULL,
    stripe_transfer_id character varying(255),
    status character varying(40) DEFAULT 'pending'::character varying NOT NULL,
    scheduled_for timestamp with time zone,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    booking_id integer,
    payment_id bigint,
    currency character(3) DEFAULT 'IRR'::bpchar NOT NULL,
    CONSTRAINT payouts_amount_pos_chk CHECK ((amount > 0)),
    CONSTRAINT payouts_status_chk CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'scheduled'::character varying, 'paid'::character varying, 'failed'::character varying, 'cancelled'::character varying, 'succeeded'::character varying])::text[])))
);


ALTER TABLE stays.payouts OWNER TO postgres;

--
-- Name: payouts_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.payouts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.payouts_id_seq OWNER TO postgres;

--
-- Name: payouts_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.payouts_id_seq OWNED BY stays.payouts.id;


--
-- Name: platform_settings; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.platform_settings (
    key character varying(80) NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.platform_settings OWNER TO postgres;

--
-- Name: preapprovals; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.preapprovals (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    host_id integer NOT NULL,
    guest_id integer NOT NULL,
    check_in date NOT NULL,
    check_out date NOT NULL,
    guests integer DEFAULT 1 NOT NULL,
    offer_price integer NOT NULL,
    message text DEFAULT ''::text NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    lock_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT preapprovals_dates_chk CHECK ((check_out > check_in)),
    CONSTRAINT preapprovals_status_chk CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'accepted'::character varying, 'expired'::character varying, 'cancelled'::character varying])::text[])))
);


ALTER TABLE stays.preapprovals OWNER TO postgres;

--
-- Name: preapprovals_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.preapprovals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.preapprovals_id_seq OWNER TO postgres;

--
-- Name: preapprovals_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.preapprovals_id_seq OWNED BY stays.preapprovals.id;


--
-- Name: refunds; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.refunds (
    id bigint NOT NULL,
    payment_id bigint NOT NULL,
    booking_id integer NOT NULL,
    provider_refund_id character varying(255),
    amount integer NOT NULL,
    currency character(3) DEFAULT 'IRR'::bpchar NOT NULL,
    status character varying(32) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT refunds_amount_check CHECK ((amount > 0)),
    CONSTRAINT refunds_status_chk CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'succeeded'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[])))
);


ALTER TABLE stays.refunds OWNER TO postgres;

--
-- Name: refunds_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.refunds_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.refunds_id_seq OWNER TO postgres;

--
-- Name: refunds_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.refunds_id_seq OWNED BY stays.refunds.id;


--
-- Name: reviews; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.reviews (
    id integer NOT NULL,
    listing_id integer NOT NULL,
    booking_id integer NOT NULL,
    reviewer_id integer NOT NULL,
    rating smallint NOT NULL,
    comment text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    rating_host smallint,
    host_reply text DEFAULT ''::text NOT NULL,
    categories jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    moderation_status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    moderation_reason text,
    revealed_at timestamp with time zone,
    private_feedback text DEFAULT ''::text NOT NULL,
    CONSTRAINT reviews_moderation_chk CHECK (((moderation_status)::text = ANY ((ARRAY['pending'::character varying, 'published'::character varying, 'hidden'::character varying, 'flagged'::character varying])::text[]))),
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT reviews_rating_host_check CHECK (((rating_host IS NULL) OR ((rating_host >= 1) AND (rating_host <= 5))))
);


ALTER TABLE stays.reviews OWNER TO postgres;

--
-- Name: reviews_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.reviews_id_seq OWNER TO postgres;

--
-- Name: reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.reviews_id_seq OWNED BY stays.reviews.id;


--
-- Name: users; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.users (
    id integer NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(255) NOT NULL,
    avatar_url text,
    is_host boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    phone_verified boolean DEFAULT false NOT NULL,
    identity_verified boolean DEFAULT false NOT NULL,
    phone character varying(40),
    username character varying(80),
    notification_prefs jsonb DEFAULT '{"sms": false, "email": true, "in_app": true}'::jsonb NOT NULL,
    refer_code character varying(40),
    refer_success_count integer DEFAULT 0 NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    preferred_first_name character varying(255),
    residential_address text,
    mailing_address text,
    emergency_contact_name character varying(255),
    emergency_contact_phone character varying(40),
    show_read_receipts boolean DEFAULT true NOT NULL,
    deactivated_at timestamp with time zone,
    profile_prompts jsonb DEFAULT '{}'::jsonb NOT NULL,
    profile_intro text,
    travel_stamps jsonb DEFAULT '{"places": [null, null, null, null, null], "show_public": true}'::jsonb NOT NULL,
    stripe_account_id character varying(255),
    stripe_onboarding_status character varying(40)
);


ALTER TABLE stays.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.users_id_seq OWNED BY stays.users.id;


--
-- Name: wishlist_collection_items; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.wishlist_collection_items (
    collection_id integer NOT NULL,
    listing_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE stays.wishlist_collection_items OWNER TO postgres;

--
-- Name: wishlist_collections; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.wishlist_collections (
    id integer NOT NULL,
    user_id integer NOT NULL,
    name character varying(120) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    share_token character varying(64)
);


ALTER TABLE stays.wishlist_collections OWNER TO postgres;

--
-- Name: wishlist_collections_id_seq; Type: SEQUENCE; Schema: stays; Owner: postgres
--

CREATE SEQUENCE stays.wishlist_collections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE stays.wishlist_collections_id_seq OWNER TO postgres;

--
-- Name: wishlist_collections_id_seq; Type: SEQUENCE OWNED BY; Schema: stays; Owner: postgres
--

ALTER SEQUENCE stays.wishlist_collections_id_seq OWNED BY stays.wishlist_collections.id;


--
-- Name: workflow_sessions; Type: TABLE; Schema: stays; Owner: postgres
--

CREATE TABLE stays.workflow_sessions (
    workflow_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer NOT NULL,
    type character varying(20) NOT NULL,
    current_step character varying(40) DEFAULT 'offering'::character varying NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    listing_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workflow_sessions_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'completed'::character varying])::text[]))),
    CONSTRAINT workflow_sessions_type_check CHECK (((type)::text = ANY ((ARRAY['home'::character varying, 'experience'::character varying, 'service'::character varying])::text[])))
);


ALTER TABLE stays.workflow_sessions OWNER TO postgres;

--
-- Name: booking_locks id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.booking_locks ALTER COLUMN id SET DEFAULT nextval('stays.booking_locks_id_seq'::regclass);


--
-- Name: bookings id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings ALTER COLUMN id SET DEFAULT nextval('stays.bookings_id_seq'::regclass);


--
-- Name: cohost_invites id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.cohost_invites ALTER COLUMN id SET DEFAULT nextval('stays.cohost_invites_id_seq'::regclass);


--
-- Name: gift_cards id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.gift_cards ALTER COLUMN id SET DEFAULT nextval('stays.gift_cards_id_seq'::regclass);


--
-- Name: guest_reviews id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews ALTER COLUMN id SET DEFAULT nextval('stays.guest_reviews_id_seq'::regclass);


--
-- Name: listing_calendar_days id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_calendar_days ALTER COLUMN id SET DEFAULT nextval('stays.listing_calendar_days_id_seq'::regclass);


--
-- Name: listing_members id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members ALTER COLUMN id SET DEFAULT nextval('stays.listing_members_id_seq'::regclass);


--
-- Name: listing_sessions id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_sessions ALTER COLUMN id SET DEFAULT nextval('stays.listing_sessions_id_seq'::regclass);


--
-- Name: listing_views id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_views ALTER COLUMN id SET DEFAULT nextval('stays.listing_views_id_seq'::regclass);


--
-- Name: listings id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listings ALTER COLUMN id SET DEFAULT nextval('stays.listings_id_seq'::regclass);


--
-- Name: messages id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.messages ALTER COLUMN id SET DEFAULT nextval('stays.messages_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.notifications ALTER COLUMN id SET DEFAULT nextval('stays.notifications_id_seq'::regclass);


--
-- Name: payments id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payments ALTER COLUMN id SET DEFAULT nextval('stays.payments_id_seq'::regclass);


--
-- Name: payouts id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payouts ALTER COLUMN id SET DEFAULT nextval('stays.payouts_id_seq'::regclass);


--
-- Name: preapprovals id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals ALTER COLUMN id SET DEFAULT nextval('stays.preapprovals_id_seq'::regclass);


--
-- Name: refunds id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.refunds ALTER COLUMN id SET DEFAULT nextval('stays.refunds_id_seq'::regclass);


--
-- Name: reviews id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews ALTER COLUMN id SET DEFAULT nextval('stays.reviews_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.users ALTER COLUMN id SET DEFAULT nextval('stays.users_id_seq'::regclass);


--
-- Name: wishlist_collections id; Type: DEFAULT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collections ALTER COLUMN id SET DEFAULT nextval('stays.wishlist_collections_id_seq'::regclass);


--
-- Name: booking_locks booking_locks_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.booking_locks
    ADD CONSTRAINT booking_locks_pkey PRIMARY KEY (id);


--
-- Name: bookings bookings_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_pkey PRIMARY KEY (id);


--
-- Name: bookings bookings_stay_no_overlap; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_stay_no_overlap EXCLUDE USING gist (listing_id WITH =, daterange(check_in, check_out, '[)'::text) WITH &&) WHERE ((((booking_kind)::text = 'stay'::text) AND ((status)::text = ANY ((ARRAY['waiting_for_payment'::character varying, 'confirmed'::character varying, 'checked_in'::character varying, 'checked_out'::character varying])::text[]))));


--
-- Name: cohost_invites cohost_invites_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.cohost_invites
    ADD CONSTRAINT cohost_invites_pkey PRIMARY KEY (id);


--
-- Name: flow_process_registry flow_process_registry_flow_key_subject_type_subject_id_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.flow_process_registry
    ADD CONSTRAINT flow_process_registry_flow_key_subject_type_subject_id_key UNIQUE (flow_key, subject_type, subject_id);


--
-- Name: flow_process_registry flow_process_registry_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.flow_process_registry
    ADD CONSTRAINT flow_process_registry_pkey PRIMARY KEY (flow_instance_id);


--
-- Name: gift_cards gift_cards_code_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.gift_cards
    ADD CONSTRAINT gift_cards_code_key UNIQUE (code);


--
-- Name: gift_cards gift_cards_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.gift_cards
    ADD CONSTRAINT gift_cards_pkey PRIMARY KEY (id);


--
-- Name: guest_reviews guest_reviews_booking_id_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_booking_id_key UNIQUE (booking_id);


--
-- Name: guest_reviews guest_reviews_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_pkey PRIMARY KEY (id);


--
-- Name: listing_calendar_days listing_calendar_days_listing_day_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_calendar_days
    ADD CONSTRAINT listing_calendar_days_listing_day_key UNIQUE (listing_id, day);


--
-- Name: listing_calendar_days listing_calendar_days_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_calendar_days
    ADD CONSTRAINT listing_calendar_days_pkey PRIMARY KEY (id);


--
-- Name: listing_members listing_members_listing_user_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members
    ADD CONSTRAINT listing_members_listing_user_key UNIQUE (listing_id, user_id);


--
-- Name: listing_members listing_members_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members
    ADD CONSTRAINT listing_members_pkey PRIMARY KEY (id);


--
-- Name: listing_sessions listing_sessions_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_sessions
    ADD CONSTRAINT listing_sessions_pkey PRIMARY KEY (id);


--
-- Name: listing_views listing_views_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_views
    ADD CONSTRAINT listing_views_pkey PRIMARY KEY (id);


--
-- Name: listings listings_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listings
    ADD CONSTRAINT listings_pkey PRIMARY KEY (id);


--
-- Name: message_typing message_typing_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.message_typing
    ADD CONSTRAINT message_typing_pkey PRIMARY KEY (listing_id, user_id, peer_id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payouts payouts_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payouts
    ADD CONSTRAINT payouts_pkey PRIMARY KEY (id);


--
-- Name: platform_settings platform_settings_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.platform_settings
    ADD CONSTRAINT platform_settings_pkey PRIMARY KEY (key);


--
-- Name: preapprovals preapprovals_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals
    ADD CONSTRAINT preapprovals_pkey PRIMARY KEY (id);


--
-- Name: refunds refunds_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.refunds
    ADD CONSTRAINT refunds_pkey PRIMARY KEY (id);


--
-- Name: reviews reviews_booking_id_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews
    ADD CONSTRAINT reviews_booking_id_key UNIQUE (booking_id);


--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: wishlist_collection_items wishlist_collection_items_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collection_items
    ADD CONSTRAINT wishlist_collection_items_pkey PRIMARY KEY (collection_id, listing_id);


--
-- Name: wishlist_collections wishlist_collections_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collections
    ADD CONSTRAINT wishlist_collections_pkey PRIMARY KEY (id);


--
-- Name: wishlist_collections wishlist_collections_user_id_name_key; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collections
    ADD CONSTRAINT wishlist_collections_user_id_name_key UNIQUE (user_id, name);


--
-- Name: workflow_sessions workflow_sessions_pkey; Type: CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.workflow_sessions
    ADD CONSTRAINT workflow_sessions_pkey PRIMARY KEY (workflow_id);


--
-- Name: idx_booking_locks_active; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_booking_locks_active ON stays.booking_locks USING btree (listing_id, check_in, check_out);


--
-- Name: idx_booking_locks_expires; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_booking_locks_expires ON stays.booking_locks USING btree (expires_at);


--
-- Name: idx_booking_locks_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_booking_locks_listing ON stays.booking_locks USING btree (listing_id, expires_at);


--
-- Name: idx_bookings_amends; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_amends ON stays.bookings USING btree (amends_booking_id) WHERE (amends_booking_id IS NOT NULL);


--
-- Name: idx_bookings_approval_deadline; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_approval_deadline ON stays.bookings USING btree (approval_deadline) WHERE (approval_deadline IS NOT NULL);


--
-- Name: idx_bookings_dates; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_dates ON stays.bookings USING btree (listing_id, check_in, check_out);


--
-- Name: idx_bookings_guest; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_guest ON stays.bookings USING btree (guest_id);


--
-- Name: idx_bookings_guest_status; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_guest_status ON stays.bookings USING btree (guest_id, status);


--
-- Name: idx_bookings_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_listing ON stays.bookings USING btree (listing_id);


--
-- Name: idx_bookings_listing_status; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_listing_status ON stays.bookings USING btree (listing_id, status);


--
-- Name: idx_bookings_payment_deadline; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_payment_deadline ON stays.bookings USING btree (payment_deadline) WHERE (payment_deadline IS NOT NULL);


--
-- Name: idx_bookings_qr_token; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_bookings_qr_token ON stays.bookings USING btree (qr_token) WHERE (qr_token IS NOT NULL);


--
-- Name: idx_bookings_source; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_source ON stays.bookings USING btree (booking_source);


--
-- Name: idx_bookings_status; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_bookings_status ON stays.bookings USING btree (status);


--
-- Name: idx_cohost_invites_host; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_cohost_invites_host ON stays.cohost_invites USING btree (host_id, created_at DESC);


--
-- Name: idx_cohost_invites_pending; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_cohost_invites_pending ON stays.cohost_invites USING btree (listing_id, lower((email)::text), role) WHERE ((status)::text = ANY ((ARRAY['sent'::character varying, 'pending'::character varying])::text[]));


--
-- Name: idx_cohost_invites_token; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_cohost_invites_token ON stays.cohost_invites USING btree (token);


--
-- Name: idx_flow_process_registry_subject; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_flow_process_registry_subject ON stays.flow_process_registry USING btree (subject_type, subject_id);


--
-- Name: idx_guest_reviews_guest; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_guest_reviews_guest ON stays.guest_reviews USING btree (guest_id, created_at DESC);


--
-- Name: idx_listing_calendar_days_lookup; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_calendar_days_lookup ON stays.listing_calendar_days USING btree (listing_id, availability, day);


--
-- Name: idx_listing_members_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_members_listing ON stays.listing_members USING btree (listing_id);


--
-- Name: idx_listing_members_user; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_members_user ON stays.listing_members USING btree (user_id);


--
-- Name: idx_listing_sessions_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_sessions_listing ON stays.listing_sessions USING btree (listing_id, starts_at);


--
-- Name: idx_listing_sessions_listing_starts; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_listing_sessions_listing_starts ON stays.listing_sessions USING btree (listing_id, starts_at);


--
-- Name: idx_listing_views_created; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_views_created ON stays.listing_views USING btree (created_at);


--
-- Name: idx_listing_views_listing_created; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listing_views_listing_created ON stays.listing_views USING btree (listing_id, created_at DESC);


--
-- Name: idx_listings_amenities_gin; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_amenities_gin ON stays.listings USING gin (amenities);


--
-- Name: idx_listings_city; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_city ON stays.listings USING btree (city);


--
-- Name: idx_listings_city_country; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_city_country ON stays.listings USING btree (city, country);


--
-- Name: idx_listings_geo; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_geo ON stays.listings USING btree (latitude, longitude);


--
-- Name: idx_listings_host; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_host ON stays.listings USING btree (host_id);


--
-- Name: idx_listings_ical_export_token; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_listings_ical_export_token ON stays.listings USING btree (ical_export_token) WHERE (ical_export_token IS NOT NULL);


--
-- Name: idx_listings_instant_book; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_instant_book ON stays.listings USING btree (instant_book) WHERE (instant_book = true);


--
-- Name: idx_listings_listing_status; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_listing_status ON stays.listings USING btree (listing_status) WHERE ((listing_status)::text <> 'deleted'::text);


--
-- Name: idx_listings_offering_type; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_offering_type ON stays.listings USING btree (offering_type);


--
-- Name: idx_listings_price; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_price ON stays.listings USING btree (price_per_night);


--
-- Name: idx_listings_property_type; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_property_type ON stays.listings USING btree (property_type);


--
-- Name: idx_listings_room_type; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_listings_room_type ON stays.listings USING btree (room_type);


--
-- Name: idx_messages_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_messages_listing ON stays.messages USING btree (listing_id, created_at);


--
-- Name: idx_messages_participants; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_messages_participants ON stays.messages USING btree (listing_id, sender_id, recipient_id);


--
-- Name: idx_messages_recipient_unread; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_messages_recipient_unread ON stays.messages USING btree (recipient_id, created_at DESC) WHERE (read_at IS NULL);


--
-- Name: idx_notifications_booking; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_notifications_booking ON stays.notifications USING btree (((payload ->> 'booking_id'::text)));


--
-- Name: idx_notifications_user; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_notifications_user ON stays.notifications USING btree (user_id, read, created_at DESC);


--
-- Name: idx_payments_booking; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_payments_booking ON stays.payments USING btree (booking_id);


--
-- Name: idx_payments_provider_payment_id; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_payments_provider_payment_id ON stays.payments USING btree (provider_payment_id) WHERE (provider_payment_id IS NOT NULL);


--
-- Name: idx_payouts_booking; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_payouts_booking ON stays.payouts USING btree (booking_id) WHERE (booking_id IS NOT NULL);


--
-- Name: idx_payouts_host_paid; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_payouts_host_paid ON stays.payouts USING btree (host_id, paid_at DESC NULLS LAST);


--
-- Name: idx_payouts_stripe_transfer_id; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_payouts_stripe_transfer_id ON stays.payouts USING btree (stripe_transfer_id) WHERE (stripe_transfer_id IS NOT NULL);


--
-- Name: idx_preapprovals_guest; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_preapprovals_guest ON stays.preapprovals USING btree (guest_id, status, expires_at);


--
-- Name: idx_preapprovals_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_preapprovals_listing ON stays.preapprovals USING btree (listing_id, status);


--
-- Name: idx_refunds_booking; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_refunds_booking ON stays.refunds USING btree (booking_id);


--
-- Name: idx_refunds_payment; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_refunds_payment ON stays.refunds USING btree (payment_id);


--
-- Name: idx_refunds_provider_refund_id; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_refunds_provider_refund_id ON stays.refunds USING btree (provider_refund_id) WHERE (provider_refund_id IS NOT NULL);


--
-- Name: idx_reviews_moderation; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_reviews_moderation ON stays.reviews USING btree (listing_id, moderation_status);


--
-- Name: idx_reviews_revealed; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_reviews_revealed ON stays.reviews USING btree (listing_id, revealed_at) WHERE (revealed_at IS NOT NULL);


--
-- Name: idx_reviews_unrevealed; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_reviews_unrevealed ON stays.reviews USING btree (booking_id) WHERE (revealed_at IS NULL);


--
-- Name: idx_users_refer_code; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_users_refer_code ON stays.users USING btree (refer_code) WHERE (refer_code IS NOT NULL);


--
-- Name: idx_users_stripe_account_id; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_users_stripe_account_id ON stays.users USING btree (stripe_account_id) WHERE (stripe_account_id IS NOT NULL);


--
-- Name: idx_users_username; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_users_username ON stays.users USING btree (lower((username)::text)) WHERE (username IS NOT NULL);


--
-- Name: idx_wishlist_collections_user; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_wishlist_collections_user ON stays.wishlist_collections USING btree (user_id);


--
-- Name: idx_wishlist_items_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_wishlist_items_listing ON stays.wishlist_collection_items USING btree (listing_id);


--
-- Name: idx_wishlist_share_token; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE UNIQUE INDEX idx_wishlist_share_token ON stays.wishlist_collections USING btree (share_token) WHERE (share_token IS NOT NULL);


--
-- Name: idx_workflow_sessions_listing; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_workflow_sessions_listing ON stays.workflow_sessions USING btree (listing_id);


--
-- Name: idx_workflow_sessions_user; Type: INDEX; Schema: stays; Owner: postgres
--

CREATE INDEX idx_workflow_sessions_user ON stays.workflow_sessions USING btree (user_id, status);


--
-- Name: booking_locks booking_locks_guest_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.booking_locks
    ADD CONSTRAINT booking_locks_guest_id_fkey FOREIGN KEY (guest_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: booking_locks booking_locks_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.booking_locks
    ADD CONSTRAINT booking_locks_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: bookings bookings_amends_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_amends_booking_id_fkey FOREIGN KEY (amends_booking_id) REFERENCES stays.bookings(id) ON DELETE SET NULL;


--
-- Name: bookings bookings_guest_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_guest_id_fkey FOREIGN KEY (guest_id) REFERENCES stays.users(id) ON DELETE RESTRICT;


--
-- Name: bookings bookings_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE RESTRICT;


--
-- Name: bookings bookings_session_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.bookings
    ADD CONSTRAINT bookings_session_id_fkey FOREIGN KEY (session_id) REFERENCES stays.listing_sessions(id) ON DELETE SET NULL;


--
-- Name: cohost_invites cohost_invites_host_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.cohost_invites
    ADD CONSTRAINT cohost_invites_host_id_fkey FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: cohost_invites cohost_invites_invitee_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.cohost_invites
    ADD CONSTRAINT cohost_invites_invitee_user_id_fkey FOREIGN KEY (invitee_user_id) REFERENCES stays.users(id) ON DELETE SET NULL;


--
-- Name: cohost_invites cohost_invites_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.cohost_invites
    ADD CONSTRAINT cohost_invites_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: gift_cards gift_cards_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.gift_cards
    ADD CONSTRAINT gift_cards_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE SET NULL;


--
-- Name: guest_reviews guest_reviews_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;


--
-- Name: guest_reviews guest_reviews_guest_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_guest_id_fkey FOREIGN KEY (guest_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: guest_reviews guest_reviews_host_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_host_id_fkey FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: guest_reviews guest_reviews_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.guest_reviews
    ADD CONSTRAINT guest_reviews_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: listing_calendar_days listing_calendar_days_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_calendar_days
    ADD CONSTRAINT listing_calendar_days_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: listing_members listing_members_invite_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members
    ADD CONSTRAINT listing_members_invite_fkey FOREIGN KEY (created_from_invite_id) REFERENCES stays.cohost_invites(id) ON DELETE SET NULL;


--
-- Name: listing_members listing_members_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members
    ADD CONSTRAINT listing_members_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: listing_members listing_members_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_members
    ADD CONSTRAINT listing_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: listing_sessions listing_sessions_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_sessions
    ADD CONSTRAINT listing_sessions_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: listing_views listing_views_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_views
    ADD CONSTRAINT listing_views_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: listing_views listing_views_viewer_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listing_views
    ADD CONSTRAINT listing_views_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES stays.users(id) ON DELETE SET NULL;


--
-- Name: listings listings_host_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.listings
    ADD CONSTRAINT listings_host_id_fkey FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE RESTRICT;


--
-- Name: message_typing message_typing_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.message_typing
    ADD CONSTRAINT message_typing_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: message_typing message_typing_peer_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.message_typing
    ADD CONSTRAINT message_typing_peer_id_fkey FOREIGN KEY (peer_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: message_typing message_typing_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.message_typing
    ADD CONSTRAINT message_typing_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: messages messages_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.messages
    ADD CONSTRAINT messages_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: messages messages_recipient_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.messages
    ADD CONSTRAINT messages_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: payments payments_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payments
    ADD CONSTRAINT payments_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;


--
-- Name: payouts payouts_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payouts
    ADD CONSTRAINT payouts_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;


--
-- Name: payouts payouts_host_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payouts
    ADD CONSTRAINT payouts_host_id_fkey FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE RESTRICT;


--
-- Name: payouts payouts_payment_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.payouts
    ADD CONSTRAINT payouts_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES stays.payments(id) ON DELETE RESTRICT;


--
-- Name: preapprovals preapprovals_guest_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals
    ADD CONSTRAINT preapprovals_guest_id_fkey FOREIGN KEY (guest_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: preapprovals preapprovals_host_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals
    ADD CONSTRAINT preapprovals_host_id_fkey FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: preapprovals preapprovals_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals
    ADD CONSTRAINT preapprovals_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: preapprovals preapprovals_lock_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.preapprovals
    ADD CONSTRAINT preapprovals_lock_id_fkey FOREIGN KEY (lock_id) REFERENCES stays.booking_locks(id) ON DELETE SET NULL;


--
-- Name: refunds refunds_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.refunds
    ADD CONSTRAINT refunds_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;


--
-- Name: refunds refunds_payment_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.refunds
    ADD CONSTRAINT refunds_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES stays.payments(id) ON DELETE RESTRICT;


--
-- Name: reviews reviews_booking_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews
    ADD CONSTRAINT reviews_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;


--
-- Name: reviews reviews_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews
    ADD CONSTRAINT reviews_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: reviews reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.reviews
    ADD CONSTRAINT reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: wishlist_collection_items wishlist_collection_items_collection_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collection_items
    ADD CONSTRAINT wishlist_collection_items_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES stays.wishlist_collections(id) ON DELETE CASCADE;


--
-- Name: wishlist_collection_items wishlist_collection_items_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collection_items
    ADD CONSTRAINT wishlist_collection_items_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;


--
-- Name: wishlist_collections wishlist_collections_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.wishlist_collections
    ADD CONSTRAINT wishlist_collections_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- Name: workflow_sessions workflow_sessions_listing_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.workflow_sessions
    ADD CONSTRAINT workflow_sessions_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE SET NULL;


--
-- Name: workflow_sessions workflow_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: stays; Owner: postgres
--

ALTER TABLE ONLY stays.workflow_sessions
    ADD CONSTRAINT workflow_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES stays.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict 9NAPOgViBaygViBSViNdxuI31f0QPWuMDfVVE7rnRAg5sTe3EpcFLZd7fuB8A3e

