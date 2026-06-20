-- Schema dump: base_entity_runtime (2026-06-18)
-- Run after: CREATE DATABASE base_entity_runtime;
--
-- PostgreSQL database dump
--

\restrict 4dwtMbERzVPc9y4poXORYZJmzLgbbdjeAUDb7dCjB9MXiUxkrnikoDmy33eEAGQ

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
-- Name: dic; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA dic;


--
-- Name: entity; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA entity;


--
-- Name: hrm; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA hrm;


--
-- Name: orpro; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA orpro;


--
-- Name: totalschool_dbo; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA totalschool_dbo;


--
-- Name: upro; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA upro;


--
-- Name: dblink; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS dblink WITH SCHEMA public;


--
-- Name: EXTENSION dblink; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION dblink IS 'connect to other PostgreSQL databases from within a database';


--
-- Name: validate_permission_route(); Type: FUNCTION; Schema: entity; Owner: -
--

CREATE FUNCTION entity.validate_permission_route() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN
    IF NEW.is_route = TRUE THEN
        IF NEW.route IS NULL OR NEW.route = '' THEN
            RAISE EXCEPTION 'Route cannot be empty when is_route is true.';
        END IF;
        ELSE
            NEW.route := NULL;
    END IF;
    RETURN NEW;
END;
 $$;


--
-- Name: base36_to_int(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.base36_to_int(base36 text) RETURNS integer
    LANGUAGE plpgsql IMMUTABLE
    AS $$
        DECLARE
            chars varchar := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            ret int := 0;
            val int := 0;
            i int;
        BEGIN
            -- Convert input to uppercase for case-insensitive matching
            base36 := upper(base36);

            -- Loop through each character in the base36 string
            FOR i IN 1..length(base36) LOOP
                val := strpos(chars, substring(base36 from length(base36)+1 - i for 1)) - 1;

                -- Check for invalid characters
                IF val < 0 THEN
                RAISE EXCEPTION 'Invalid character in base36 string';
                END IF;

                -- Add the character's value to the result, considering its position
                ret := ret + val * power(36, i - 1);
            END LOOP;

            RETURN ret;
        END;
        
$$;


--
-- Name: clone_bkfv14_eblaghformoalemnemone_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_bkfv14_eblaghformoalemnemone_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        BEGIN

            TRUNCATE hrm.bkfv14_eblaghformoalemnemone RESTART IDENTITY CASCADE;
            INSERT INTO hrm.bkfv14_eblaghformoalemnemone (
                row_id, empt1_employees_id, empt1_employees_name, empt1_employees_lastname, empt1_employees_nationalid, orgt1_orgunits_code, orgt1_orgunits_desc, bkft3_teachinghourtype_pkey, bkft3_teachinghourtype_description, bkft2_significationdetail_hours, orgt3_orgposition_desc, orgt3_orgposition_code, orgt1_orgunits_code_main, orgt1_orgunits_desc_main, bkft2_significationdetail_salarycondition, regioncode, orgt46_unitattribute_code, orgt46_unitattribute_desc, schoolgendercode, schoolgendervalue, pubt7_educationalperiod_code, pubt7_educationalperiod_desc, bkft86_supervisor_pkey, pr_rand_id, or_path, or_main_path
            )
            SELECT 
                row_id, empt1_employees_id, empt1_employees_name, empt1_employees_lastname, empt1_employees_nationalid, orgt1_orgunits_code, orgt1_orgunits_desc, bkft3_teachinghourtype_pkey, bkft3_teachinghourtype_description, bkft2_significationdetail_hours, orgt3_orgposition_desc, orgt3_orgposition_code, orgt1_orgunits_code_main, orgt1_orgunits_desc_main, bkft2_significationdetail_salarycondition, regioncode, orgt46_unitattribute_code, orgt46_unitattribute_desc, schoolgendercode, schoolgendervalue, pubt7_educationalperiod_code, pubt7_educationalperiod_desc, bkft86_supervisor_pkey, pr_rand_id, or_path, or_main_path
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT
                    row_id, empt1_employees_id, empt1_employees_name, empt1_employees_lastname, empt1_employees_nationalid, orgt1_orgunits_code, orgt1_orgunits_desc, bkft3_teachinghourtype_pkey, bkft3_teachinghourtype_description, bkft2_significationdetail_hours, orgt3_orgposition_desc, orgt3_orgposition_code, orgt1_orgunits_code_main, orgt1_orgunits_desc_main, bkft2_significationdetail_salarycondition, regioncode, orgt46_unitattribute_code, orgt46_unitattribute_desc, schoolgendercode, schoolgendervalue, pubt7_educationalperiod_code, pubt7_educationalperiod_desc, bkft86_supervisor_pkey, pr_rand_id, or_path, or_main_path
                FROM hrm.bkfv14_eblaghformoalemnemone
            $b$) AS t(
                row_id bigint, 
                empt1_employees_id text, empt1_employees_name text, empt1_employees_lastname text, empt1_employees_nationalid text,
                orgt1_orgunits_code text, orgt1_orgunits_desc text, bkft3_teachinghourtype_pkey text, 
                bkft3_teachinghourtype_description text, bkft2_significationdetail_hours text, orgt3_orgposition_desc text, 
                orgt3_orgposition_code text, orgt1_orgunits_code_main text, orgt1_orgunits_desc_main text, 
                bkft2_significationdetail_salarycondition text, regioncode text, orgt46_unitattribute_code text, 
                orgt46_unitattribute_desc text, schoolgendercode text, schoolgendervalue text, pubt7_educationalperiod_code text, 
                pubt7_educationalperiod_desc text, bkft86_supervisor_pkey text, pr_rand_id text, or_path text, or_main_path text
            );

            
        END
        $_$;


--
-- Name: clone_empv48_employeeorgposition_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_empv48_employeeorgposition_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        BEGIN

            
            TRUNCATE hrm.empv48_employeeorgposition RESTART IDENTITY CASCADE;
            INSERT INTO hrm.empv48_employeeorgposition (
                row_id, "EMPT1_Employees_ID", "EMPT1_Employees_Name", "EMPT1_Employees_LastName", "EMPT1_Employees_NationalID", "ORGT3_OrgPosition_Code", "ORGT3_OrgPosition_Desc", "ORGT21_JobFields_Code", "ORGT21_JobFields_Desc", "ORGT21_JobFields_IsEducational", "UnitNotes", "UnitDesc", "ORGT1_OrgUnits_LevelNo", "ORGT21_JobFields_PKey", "SchoolNotes", "SchoolDesc", "ORGT42_OrgChartStructure_Desc", "ORGT42_OrgChartStructure_Pkey", "ORGT18_OrgType_Code", "ORGT18_OrgType_Desc", "EMPT1_Employees_BirthDate", "EMPT1_Employees_FatherName", "EMPT1_Employees_BirthCertificateSeri", "EMPT1_Employees_BirthCertificateRadif", "EMPT1_Employees_BirthCertificateSerial", "EMPT1_Employees_Sabtahval", "PUBT1_GeographicAreas_BirthPlace", "PUBT1_GeographicAreas_IssuePlace", "ORGT23_OrgStructureType_Code"
            )
            SELECT 
                row_id, "EMPT1_Employees_ID", "EMPT1_Employees_Name", "EMPT1_Employees_LastName", "EMPT1_Employees_NationalID", "ORGT3_OrgPosition_Code", "ORGT3_OrgPosition_Desc", "ORGT21_JobFields_Code", "ORGT21_JobFields_Desc", "ORGT21_JobFields_IsEducational", "UnitNotes", "UnitDesc", "ORGT1_OrgUnits_LevelNo", "ORGT21_JobFields_PKey", "SchoolNotes", "SchoolDesc", "ORGT42_OrgChartStructure_Desc", "ORGT42_OrgChartStructure_Pkey", "ORGT18_OrgType_Code", "ORGT18_OrgType_Desc", "EMPT1_Employees_BirthDate", "EMPT1_Employees_FatherName", "EMPT1_Employees_BirthCertificateSeri", "EMPT1_Employees_BirthCertificateRadif", "EMPT1_Employees_BirthCertificateSerial", "EMPT1_Employees_Sabtahval", "PUBT1_GeographicAreas_BirthPlace", "PUBT1_GeographicAreas_IssuePlace", "ORGT23_OrgStructureType_Code"
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT
                    row_id, "EMPT1_Employees_ID", "EMPT1_Employees_Name", "EMPT1_Employees_LastName", "EMPT1_Employees_NationalID", "ORGT3_OrgPosition_Code", "ORGT3_OrgPosition_Desc", "ORGT21_JobFields_Code", "ORGT21_JobFields_Desc", "ORGT21_JobFields_IsEducational", "UnitNotes", "UnitDesc", "ORGT1_OrgUnits_LevelNo", "ORGT21_JobFields_PKey", "SchoolNotes", "SchoolDesc", "ORGT42_OrgChartStructure_Desc", "ORGT42_OrgChartStructure_Pkey", "ORGT18_OrgType_Code", "ORGT18_OrgType_Desc", "EMPT1_Employees_BirthDate", "EMPT1_Employees_FatherName", "EMPT1_Employees_BirthCertificateSeri", "EMPT1_Employees_BirthCertificateRadif", "EMPT1_Employees_BirthCertificateSerial", "EMPT1_Employees_Sabtahval", "PUBT1_GeographicAreas_BirthPlace", "PUBT1_GeographicAreas_IssuePlace", "ORGT23_OrgStructureType_Code"
                FROM hrm.empv48_employeeorgposition
            $b$) AS t(
                row_id bigint, 
                "EMPT1_Employees_ID" text, "EMPT1_Employees_Name" text, "EMPT1_Employees_LastName" text, 
                "EMPT1_Employees_NationalID" text, "ORGT3_OrgPosition_Code" bigint, "ORGT3_OrgPosition_Desc" text, 
                "ORGT21_JobFields_Code" bigint, "ORGT21_JobFields_Desc" text, "ORGT21_JobFields_IsEducational" text, 
                "UnitNotes" text, "UnitDesc" text, "ORGT1_OrgUnits_LevelNo" bigint, "ORGT21_JobFields_PKey" bigint, 
                "SchoolNotes" text, "SchoolDesc" text, "ORGT42_OrgChartStructure_Desc" text, "ORGT42_OrgChartStructure_Pkey" text, 
                "ORGT18_OrgType_Code" bigint, "ORGT18_OrgType_Desc" text, "EMPT1_Employees_BirthDate" text, 
                "EMPT1_Employees_FatherName" text, "EMPT1_Employees_BirthCertificateSeri" text, 
                "EMPT1_Employees_BirthCertificateRadif" text, "EMPT1_Employees_BirthCertificateSerial" text, 
                "EMPT1_Employees_Sabtahval" text, "PUBT1_GeographicAreas_BirthPlace" text, 
                "PUBT1_GeographicAreas_IssuePlace" text, "ORGT23_OrgStructureType_Code" text
            );





        END
        $_$;


--
-- Name: clone_entity_ir_organ_class_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_entity_ir_organ_class_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        DECLARE
            new_table_row_count bigint;
            min_table_row_count bigint;
        BEGIN

            min_table_row_count := 500000;
            SELECT row_count FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT COUNT(1) AS row_count FROM proc.ir_organ_class
            $b$) AS t1(row_count bigint)
            INTO new_table_row_count;

            -- Check if db_table_list is null
            IF new_table_row_count IS NULL  OR new_table_row_count < min_table_row_count THEN
                RAISE NOTICE 'No valid tables found in the source database.';
                RETURN;
            END IF;




            UPDATE entity.ir_organ_class t1 SET
                status=t2.status,
                or_rand_id=t2.or_rand_id,
                or_path=t2.or_path,
                meta=t2.meta
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT * FROM proc.ir_organ_class
            $b$) AS t2(
                row_id bigint, rand_id text, cr timestamp with time zone, rev_seq smallint, up timestamp with time zone, 
                status smallint, name text, path text[], or_rand_id text, or_path text[], meta jsonb
            )
            WHERE t1.path[1]=t2.path[1];
            -- UPDATE 711915

            -- SELECT setval('entity.ir_organ_class_row_id_seq', (SELECT max(row_id) FROM entity.ir_organ_class));
            INSERT INTO entity.ir_organ_class(
                rand_id, cr, rev_seq, up, status, name, path, or_rand_id, or_path, meta
            )
            SELECT 
                t1.rand_id, t1.cr, t1.rev_seq, t1.up, t1.status, t1.name, t1.path, t1.or_rand_id, t1.or_path, t1.meta
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT * FROM proc.ir_organ_class
            $b$) AS t1(
                row_id bigint, rand_id text, cr timestamp with time zone, rev_seq smallint, up timestamp with time zone, 
                status smallint, name text, path text[], or_rand_id text, or_path text[], meta jsonb
            )
            LEFT JOIN entity.ir_organ_class t2
            ON t1.path[1]=t2.path[1]
            WHERE t2.row_id IS NULL;

            -- VACUUM ANALYZE entity.ir_organ_class;

        END
        $_$;


--
-- Name: clone_from_ir_organs_new_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_from_ir_organs_new_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        BEGIN
            -- -- run in base_entity
            INSERT INTO entity.ir_organs (
                rand_id, cr, rev_seq, up, status, name, path, meta, sida, local_id, sida2
            )
            SELECT 
                rand_id, cr, rev_seq, up, status, name, path, meta, sida, local_id, sida2
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT 
                    rand_id, cr, rev_seq, up, status, name, path, meta, sida, local_id, sida2
                FROM entity.ir_organs_new
            $b$) AS t(
                rand_id text, 
                cr timestamp with time zone, rev_seq smallint, up timestamp with time zone, 
                status smallint, name text, path text[],
                meta jsonb, sida jsonb, local_id text, sida2 jsonb
            );
            
        END
        $_$;


--
-- Name: clone_student_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_student_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        BEGIN
            

            TRUNCATE totalschool_dbo.students RESTART IDENTITY CASCADE;
            INSERT INTO totalschool_dbo.students (
                id, danastudentcode, nationalcode, firstname, lastname, fathername, idno, issueplace, sabtplacecode, birthdate, 
                birthplace, sextype_id, serialid, seritype_id, radifid, entrancetimeyeartype_id, state_id, region_id, school_id, 
                stagetype_id, gradetype_id, major_id, classroom_id, timeyeartype_id, timedoretype_id, studenttype_id, 
                studentstatetype_id, jaheshirahnamaee, nationalitytype_id, religiontype_id, mazhabtype_id, familystatetype_id, 
                fathermadraktype_id, fatherjobtype_id, mothermadraktype_id, motherjobtype_id, bodystatetype_id, lefthand, 
                seektype_id, soldierstatetype_id, marriagestatetype_id, housestatetype_id, homeaddress, homepostalcode, 
                hometelephone, fathermobilenumber, mothermobilenumber, studentmobilenumber, studentemailaddress, mothername, 
                motherlastname, fathernationalcode, mothernationalcode, othernationalcode, fatheremailaddress, motheremailaddress, 
                recordrowversion, sarparast, fatheridno, fatherissueplace, fatherbirthdate, motherbirthdate, otherbirthdate, 
                studentmobilegoverment, fatherworkaddress, motherworkaddress, fatherinsurancenumber, motherinsurancenumber
            )
            SELECT 
                id, danastudentcode, nationalcode, firstname, lastname, fathername, idno, issueplace, sabtplacecode, birthdate, 
                birthplace, sextype_id, serialid, seritype_id, radifid, entrancetimeyeartype_id, state_id, region_id, school_id, 
                stagetype_id, gradetype_id, major_id, classroom_id, timeyeartype_id, timedoretype_id, studenttype_id, 
                studentstatetype_id, jaheshirahnamaee, nationalitytype_id, religiontype_id, mazhabtype_id, familystatetype_id, 
                fathermadraktype_id, fatherjobtype_id, mothermadraktype_id, motherjobtype_id, bodystatetype_id, lefthand, 
                seektype_id, soldierstatetype_id, marriagestatetype_id, housestatetype_id, homeaddress, homepostalcode, 
                hometelephone, fathermobilenumber, mothermobilenumber, studentmobilenumber, studentemailaddress, mothername, 
                motherlastname, fathernationalcode, mothernationalcode, othernationalcode, fatheremailaddress, motheremailaddress, 
                recordrowversion, sarparast, fatheridno, fatherissueplace, fatherbirthdate, motherbirthdate, otherbirthdate, 
                studentmobilegoverment, fatherworkaddress, motherworkaddress, fatherinsurancenumber, motherinsurancenumber
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT * FROM totalschool_dbo.student
            $b$) AS t(
                id text, danastudentcode text, nationalcode text, firstname text, lastname text, fathername text, idno text, issueplace text, sabtplacecode text, birthdate text, 
                birthplace text, sextype_id text, serialid text, seritype_id text, radifid text, entrancetimeyeartype_id text, state_id text, region_id text, school_id text, 
                stagetype_id text, gradetype_id text, major_id text, classroom_id text, timeyeartype_id text, timedoretype_id text, studenttype_id text, 
                studentstatetype_id text, jaheshirahnamaee text, nationalitytype_id text, religiontype_id text, mazhabtype_id text, familystatetype_id text, 
                fathermadraktype_id text, fatherjobtype_id text, mothermadraktype_id text, motherjobtype_id text, bodystatetype_id text, lefthand text, 
                seektype_id text, soldierstatetype_id text, marriagestatetype_id text, housestatetype_id text, homeaddress text, homepostalcode text, 
                hometelephone text, fathermobilenumber text, mothermobilenumber text, studentmobilenumber text, studentemailaddress text, mothername text, 
                motherlastname text, fathernationalcode text, mothernationalcode text, othernationalcode text, fatheremailaddress text, motheremailaddress text, 
                recordrowversion text, sarparast text, fatheridno text, fatherissueplace text, fatherbirthdate text, motherbirthdate text, otherbirthdate text, 
                studentmobilegoverment text, fatherworkaddress text, motherworkaddress text, fatherinsurancenumber text, motherinsurancenumber text
            );
            -- INSERT 0 22367110
            -- Query returned successfully in 20 min 32 secs.

            
        END
        $_$;


--
-- Name: clone_upro_p_person_organ_profiles_new_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_upro_p_person_organ_profiles_new_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        DECLARE
            new_table_row_count bigint;
            min_table_row_count bigint;
        BEGIN

            min_table_row_count := 1500000;
            SELECT row_count FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT COUNT(1) AS row_count FROM upro_p.person_organ_profiles_new WHERE branch IN (
                    'roles.admin', 'roles.staff', 'roles.teacher', 'roles.mvn-amoozesh', 'roles.mvn-parvaresh', 'roles.mvn-ejra',
                    'roles.mvn-fanavari', 'roles.mvn-omomi', 'roles.mvn-fanni', 'roles.mshvr', 'roles.mrghb-slmt'
                )
            $b$) AS t1(row_count bigint)
            INTO new_table_row_count;

            -- Check if db_table_list is null
            IF new_table_row_count IS NULL  OR new_table_row_count < min_table_row_count THEN
                RAISE NOTICE 'No valid tables found in the source database.';
                RETURN;
            END IF;



            -- Transfer Data To base_entity
            DELETE FROM upro.person_organ_profiles WHERE branch IN (
                'roles.admin', 'roles.staff', 'roles.teacher', 'roles.mvn-amoozesh', 'roles.mvn-parvaresh', 'roles.mvn-ejra',
                'roles.mvn-fanavari', 'roles.mvn-omomi', 'roles.mvn-fanni', 'roles.mshvr', 'roles.mrghb-slmt'
            );
            INSERT INTO upro.person_organ_profiles (
                up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
            )
            SELECT 
                up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT 
                    up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
                FROM upro_p.person_organ_profiles_new WHERE branch IN (
                    'roles.admin', 'roles.staff', 'roles.teacher', 'roles.mvn-amoozesh', 'roles.mvn-parvaresh', 'roles.mvn-ejra',
                    'roles.mvn-fanavari', 'roles.mvn-omomi', 'roles.mvn-fanni', 'roles.mshvr', 'roles.mrghb-slmt'
                )
            $b$) AS t(
                up_by text, up_ip text, pr_rand_id text, or_rand_id text, or_path text[],
                start_date date, end_date date, branch text, meta jsonb, status smallint
            );
            -- INSERT 0 1712323
            -- Query returned successfully in 1 min 40 secs.
            -- INSERT 0 1906043
            -- Query returned successfully in 1 min 46 secs.
            -- INSERT 0 2333919
            -- Query returned successfully in 4 min 19 secs.



        END
        $_$;


--
-- Name: clone_upro_s_person_organ_profiles_new_table_to_master_db(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.clone_upro_s_person_organ_profiles_new_table_to_master_db()
    LANGUAGE plpgsql
    AS $_$
        DECLARE
            new_table_row_count bigint;
            min_table_row_count bigint;
        BEGIN

            min_table_row_count := 20000000;
            SELECT row_count FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT COUNT(1) AS row_count FROM upro_s.person_organ_profiles_new WHERE branch='roles.student'
            $b$) AS t1(row_count bigint)
            INTO new_table_row_count;

            -- Check if db_table_list is null
            IF new_table_row_count IS NULL  OR new_table_row_count < min_table_row_count THEN
                RAISE NOTICE 'No valid tables found in the source database.';
                RETURN;
            END IF;



            DELETE FROM upro.person_organ_profiles WHERE branch='roles.student';
            INSERT INTO upro.person_organ_profiles(
                up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
            )
            SELECT 
                up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
            FROM dblink('dbname=base_entity_uptodate', $b$
                SELECT
                    up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
                FROM upro_s.person_organ_profiles_new WHERE branch='roles.student'
            $b$) AS t(
                up_by text, up_ip text, pr_rand_id text, or_rand_id text, or_path text[],
                start_date date, end_date date, branch text, meta jsonb, status smallint
            );
            -- INSERT 0 22199268
            -- Query returned successfully in 23 min 59 secs.

            -- INSERT 0 22827104
            -- Query returned successfully in 55 min 33 secs.


        END
        $_$;


--
-- Name: dbclone_fn_sub_get_db_tables_list(text, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dbclone_fn_sub_get_db_tables_list(host text, port text, username text, passkey text, source_dbname text, table_type text) RETURNS text[]
    LANGUAGE plpgsql
    AS $_$
DECLARE
    db_table_list TEXT[];
BEGIN
    -- Execute dblink query to get the list of tables/views from the remote database
    EXECUTE format(
        $a$
        SELECT array_agg(table_name || '.' || table_schema)
        FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT table_name, table_schema
            FROM information_schema.tables
            WHERE table_type = %6$L
              AND table_schema !~ '^pg_' 
              AND table_schema != 'information_schema'
              AND (table_schema || '.' || table_name) <> 'public.backup_logs'
        $b$) AS t(table_name text, table_schema text)
        $a$, host, port, source_dbname, username, passkey, table_type
    )
    INTO db_table_list;

    -- Return the list of tables/views
    RETURN db_table_list;
END;
$_$;


--
-- Name: dbclone_fn_sub_get_table_def(text, text, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dbclone_fn_sub_get_table_def(host text, port text, username text, passkey text, source_dbname text, tbl_name text, tbl_schema text) RETURNS record
    LANGUAGE plpgsql
    AS $_$
DECLARE
    table_def RECORD;
BEGIN
    EXECUTE format($a$
        SELECT 
            table_name,
            table_create_script AS create_script,
            string_agg('"' || column_name || '"', ', ' ORDER BY ordinal_position) AS cols_names,
            string_agg(column_definition, ', ' ORDER BY ordinal_position) AS cols_defs
        FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT 
                table_name, 
                ordinal_position,
                column_name,
                '"' || column_name || '" ' || get_table_column_type(t1) || COALESCE('(' || character_maximum_length || ')', '') AS column_definition,
                generate_table_create_script('%6$s', '%7$s') AS table_create_script
            FROM information_schema.columns t1
            WHERE 
                table_schema = '%6$s' 
                AND table_name = '%7$s'
        $b$) AS t(
            table_name name, 
            ordinal_position int, 
            column_name text,
            column_definition text,
            table_create_script text
        )
        GROUP BY table_name, table_create_script;
    $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name)
    INTO table_def;

    -- Return the table def
    RETURN table_def;
END;
$_$;


--
-- Name: dbclone_sp_sub_add_helper_fns_to_remote_server(text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_add_helper_fns_to_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    run_result int;
BEGIN

    SELECT 1 INTO run_result
    FROM dblink(
        format('dbname=%s host=%s port=%s user=%s password=%s', source_dbname, host, port, username, passkey),
        $b$ 
        DO $do$ 
        BEGIN 
            IF NOT EXISTS (
                SELECT 1
                FROM pg_proc
                WHERE proname = 'generate_table_create_script'
            ) THEN
                CREATE OR REPLACE FUNCTION generate_table_create_script (p_schema_name text, p_table_name text)
                RETURNS text
                LANGUAGE plpgsql
                AS $c$
                DECLARE
                    column_record RECORD;
                    constraint_record RECORD;
                    pk_columns text := '';
                    column_definitions text := '';
                    constraint_definitions text := '';
                    create_table_script text;
                    first_column boolean := true;
                    first_pk_column boolean := true;
                BEGIN
                    -- Initialize the CREATE TABLE script with the table name
                    create_table_script := format('CREATE TABLE IF NOT EXISTS %I.%I (', p_schema_name, p_table_name);

                    -- Loop through all columns in the specified table
                    FOR column_record IN
                        SELECT 
                            a.attname AS column_name,
                            pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
                            (SELECT substring(pg_catalog.pg_get_expr(d.adbin, d.adrelid) for 128)
                            FROM pg_catalog.pg_attrdef d
                            WHERE d.adrelid = a.attrelid AND d.adnum = a.attnum AND a.atthasdef) AS default_value,
                            a.attnotnull AS not_null,
                            (SELECT CASE 
                                        WHEN c.collname = 'default' THEN 'pg_catalog."default"'
                                        ELSE c.collname 
                                    END 
                            FROM pg_collation c WHERE c.oid = a.attcollation) AS collation
                        FROM pg_catalog.pg_attribute a
                        WHERE a.attrelid = format('%s.%s', p_schema_name, p_table_name)::regclass
                        AND a.attnum > 0 AND NOT a.attisdropped
                        ORDER BY a.attnum
                    LOOP
                        -- Append comma if not the first column
                        IF NOT first_column THEN
                            column_definitions := column_definitions || ', ';
                        END IF;

                        -- Construct the column definition
                        column_definitions := column_definitions || format('%I %s', column_record.column_name, column_record.data_type);

                        -- Add NOT NULL if applicable
                        IF column_record.not_null THEN
                            column_definitions := column_definitions || ' NOT NULL';
                        END IF;

                        -- Add default value if applicable
                        IF column_record.default_value IS NOT NULL THEN
                            column_definitions := column_definitions || ' DEFAULT ' || column_record.default_value;
                        END IF;

                        -- Add COLLATE if applicable (for text-based columns)
                        IF column_record.collation IS NOT NULL AND (column_record.data_type LIKE 'text%' OR column_record.data_type LIKE 'varchar%' OR column_record.data_type LIKE 'char%') THEN
                            column_definitions := column_definitions || format(' COLLATE %s', column_record.collation);
                        END IF;

                        -- Mark that the first column has been processed
                        first_column := false;
                    END LOOP;

                    -- Fetch primary key constraint details
                    FOR column_record IN
                        SELECT a.attname AS column_name
                        FROM pg_index i
                        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
                        WHERE i.indrelid = format('%s.%s', p_schema_name, p_table_name)::regclass
                        AND i.indisprimary
                    LOOP
                        -- Append primary key columns
                        IF NOT first_pk_column THEN
                            pk_columns := pk_columns || ', ';
                        END IF;

                        pk_columns := pk_columns || format('%I', column_record.column_name);
                        first_pk_column := false;
                    END LOOP;

                    -- Add PRIMARY KEY constraint if available
                    IF pk_columns <> '' THEN
                        constraint_definitions := constraint_definitions || format(', CONSTRAINT %s_pkey PRIMARY KEY (%s)', p_table_name, pk_columns);
                    END IF;

                    -- Fetch other constraints (UNIQUE, FOREIGN KEY, etc.)
                    FOR constraint_record IN
                        SELECT conname,
                            pg_catalog.pg_get_constraintdef(c.oid, true) AS condef
                        FROM pg_catalog.pg_constraint c
                        WHERE c.conrelid = format('%s.%s', p_schema_name, p_table_name)::regclass
                        AND c.contype <> 'p'  -- Skip primary keys (already handled)
                    LOOP
                        -- Append constraints like UNIQUE and FOREIGN KEY
                        constraint_definitions := constraint_definitions || format(', CONSTRAINT %I %s', constraint_record.conname, constraint_record.condef);
                    END LOOP;

                    -- Finalize the CREATE TABLE script
                    create_table_script := create_table_script || column_definitions || constraint_definitions || ');';

                    -- Return the generated script
                    RETURN create_table_script;

                END
                $c$;
            END IF;
        END $do$;

        DO $do$ 
        BEGIN 
            IF NOT EXISTS (
                SELECT 1
                FROM pg_proc
                WHERE proname = 'get_table_column_type'
            ) THEN
                -- Create the function if it doesn't exist
                CREATE OR REPLACE FUNCTION get_table_column_type(col information_schema.columns)
                RETURNS text
                LANGUAGE plpgsql
                AS $c$
                BEGIN
                    IF col.data_type != 'ARRAY' THEN
                        RETURN col.data_type;
                    ELSE
                        CASE col.udt_name
                            WHEN '_int4' THEN RETURN 'int[]';
                            WHEN '_int2' THEN RETURN 'smallint[]';
                            ELSE RETURN REPLACE(col.udt_name, '_', '') || '[]';
                        END CASE;
                    END IF;
                END;
                $c$;
            END IF;
        END $do$;

    $b$) AS t(result text);
    
END
$_$;


--
-- Name: dbclone_sp_sub_add_log_to_backup_logs(text, text, text, text, text, text, text, text, boolean); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_add_log_to_backup_logs(IN host text, IN port text, IN username text, IN source_dbname text, IN tbl_schema text, IN tbl_name text, IN source_schema text, IN source_table_name text, IN to_materialized boolean)
    LANGUAGE plpgsql
    AS $$
BEGIN
    INSERT INTO backup_logs(host, user_name, db_name, schema_name, table_name, params) 
    VALUES (host, username, source_dbname, tbl_schema, tbl_name, 
        jsonb_build_object(
            'source_dbname', source_dbname, 
            'source_schema', source_schema, 
            'source_table_name', source_table_name,
            'to_materialized', to_materialized
        )
    );
END
$$;


--
-- Name: dbclone_sp_sub_clone_all_type_fns_from_remote_server(text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_clone_all_type_fns_from_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    function_record RECORD;
BEGIN
    -- Clone Functions
    FOR function_record IN
        SELECT
            schema_name,
            function_name,
            function_definition
        FROM dblink(
            format('dbname=%s port=%s host=%s user=%s password=%s', source_dbname, port, host, username, passkey),
            $a$
                SELECT 
                    p.nspname AS schema_name, 
                    p.proname AS function_name, 
                    pg_get_functiondef(p.oid) AS function_definition
                FROM (
                    SELECT
                        n.nspname,
                        p1.proname,
                        p1.oid
                    FROM pg_proc p1
                    JOIN pg_namespace n ON n.oid = p1.pronamespace
                    WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname NOT LIKE 'information_schema'
                ) p
                LEFT JOIN pg_depend d ON d.objid = p.oid AND d.deptype = 'e'
                WHERE d.objid IS NULL
            $a$
        ) AS t(schema_name text, function_name text, function_definition text)
    LOOP
        -- Optionally filter by schema or function name
        IF 
            source_schema IS NOT NULL AND function_record.schema_name <> source_schema
        THEN
            CONTINUE;
        END IF;
        
        EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I;', function_record.schema_name);
        
        -- Create function in the target database
        EXECUTE function_record.function_definition;
    END LOOP;
END
$_$;


--
-- Name: dbclone_sp_sub_clone_related_indexes_from_remote_server(text, text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_clone_related_indexes_from_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    index_record RECORD;
BEGIN
    -- Clone Indexes
    FOR index_record IN
        SELECT schemaname, tablename, tablespace, indexname, indexdef
        FROM dblink(
            format('dbname=%s port=%s host=%s user=%s password=%s', source_dbname, port, host, username, passkey),
            $a$
            SELECT schemaname, tablename, tablespace, indexname, indexdef FROM pg_indexes
            WHERE schemaname !~ '^pg_' AND indexdef !~ '^CREATE UNIQUE INDEX'
        $a$) AS t( schemaname text, tablename text, tablespace text, indexname text, indexdef text)
    LOOP
        IF 
            (source_schema IS NOT NULL AND index_record.schemaname <> source_schema)
            OR 
            (source_table_name IS NOT NULL AND index_record.tablename !~ source_table_name)
        THEN
            CONTINUE;
        END IF;
        
        RAISE NOTICE 'Index script: %', index_record.indexdef;
        -- Execute the index creation statement
        EXECUTE index_record.indexdef;

    END LOOP;

END
$_$;


--
-- Name: dbclone_sp_sub_clone_related_sequences_from_remote_server(text, text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_clone_related_sequences_from_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    sequence_record RECORD;
BEGIN
    -- Clone Sequences
    FOR sequence_record IN
        SELECT 
            schemaname, 
            sequencename, 
            format($a$
                CREATE SEQUENCE IF NOT EXISTS %1$s.%2$s
                    INCREMENT %3$s
                    START %4$s
                    MINVALUE %5$s
                    MAXVALUE %6$s
                    CACHE %7$s;
            $a$, schemaname, sequencename, increment_by, start_value, min_value, max_value, cache_size) AS sequence_definition, 
            last_value
        FROM dblink(
            format('dbname=%s port=%s host=%s user=%s password=%s', source_dbname, port, host, username, passkey),
            $a$
                SELECT 
                    schemaname, sequencename, increment_by, start_value, min_value, max_value, cache_size, last_value
                FROM pg_sequences
                WHERE schemaname !~ '^pg_' 
            $a$
        ) AS t( schemaname text, sequencename text, increment_by bigint, start_value bigint, min_value bigint, max_value bigint, cache_size bigint, last_value bigint)
    LOOP
        -- Optionally filter by schema or table name
        IF 
            (source_schema IS NOT NULL AND sequence_record.schemaname <> source_schema)
            OR 
            (source_table_name IS NOT NULL AND sequence_record.sequencename !~ source_table_name)
        THEN
            CONTINUE;
        END IF;

        

        EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I;', sequence_record.schemaname);

        -- Create the sequence on the target database
        EXECUTE sequence_record.sequence_definition;

        -- Set sequence value to the last known value
        EXECUTE format('SELECT setval(''%I.%I'', %L)', sequence_record.schemaname, sequence_record.sequencename, sequence_record.last_value);
    END LOOP;

END
$_$;


--
-- Name: dbclone_sp_sub_clone_related_views_from_remote_server(text, text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_clone_related_views_from_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    table_record text;
    db_view_list text[];
    tbl_name text;
    tbl_schema text;
    view_definition text;
BEGIN
        
    -- Retrieve the list of views from the source database
    EXECUTE format(
        $a$
        SELECT array_agg(table_name || '.' || table_schema)
        FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT table_name, table_schema
            FROM information_schema.views
            WHERE table_schema !~ '^pg_' AND table_schema != 'information_schema'
        $b$) AS t(table_name text, table_schema text);
        $a$, host, port, source_dbname, username, passkey)
    INTO db_view_list;

    -- Check if db_view_list is null
    IF db_view_list IS NULL THEN
        RAISE NOTICE 'No views found in the source database.';
        RETURN;
    END IF;

    
    -- Clone Views
    FOREACH table_record IN ARRAY db_view_list
    LOOP
        tbl_name := split_part(table_record, '.', 1);
        tbl_schema := split_part(table_record, '.', 2);

        IF 
            (source_schema IS NOT NULL AND tbl_schema <> source_schema)
            OR 
            (source_table_name IS NOT NULL AND tbl_name !~ source_table_name)
        THEN
            CONTINUE;
        END IF;


        -- Retrieve view definition
        EXECUTE format($a$
            SELECT view_definition
            FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
                SELECT view_definition
                FROM information_schema.views
                WHERE table_schema = '%6$s' AND table_name = '%7$s'
            $b$) AS t(view_definition text);
        $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name)
        INTO view_definition;

        EXECUTE format($a$
            CREATE SCHEMA IF NOT EXISTS %6$s;
            CREATE OR REPLACE VIEW %6$s.%7$s AS %8$s;
        $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name, view_definition);
    END LOOP;
    

END
$_$;


--
-- Name: dbclone_sp_sub_create_log_table(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_create_log_table()
    LANGUAGE plpgsql
    AS $$
BEGIN
    
    CREATE TABLE IF NOT EXISTS backup_logs(
        row_id bigserial PRIMARY key,
        cr timestamp with time zone NOT NULL DEFAULT now(),
        host text,
        user_name text,
        db_name text,
        schema_name text,
        table_name text,
        params jsonb
    );
END
$$;


--
-- Name: dbclone_sp_sub_create_materialized_view_from_table_def_record(text, text, text, text, text, text, record); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_create_materialized_view_from_table_def_record(IN host text, IN port text, IN username text, IN passkey text, IN tbl_schema text, IN tbl_name text, IN table_def record)
    LANGUAGE plpgsql
    AS $_$
BEGIN
    
    EXECUTE format($a$
        CREATE SCHEMA IF NOT EXISTS %6$s;
        DROP MATERIALIZED VIEW IF EXISTS %6$s.%7$s;
        CREATE MATERIALIZED VIEW %6$s.%7$s AS SELECT * 
        FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT * FROM %6$s.%7$s
        $b$) AS t(%8$s) WITH DATA;
    $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name, table_def.cols_defs);

END
$_$;


--
-- Name: dbclone_sp_sub_create_table_and_clone_data(text, text, text, text, text, text, text, record, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_create_table_and_clone_data(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN tbl_schema text, IN tbl_name text, IN table_def record, IN max_rows_length integer DEFAULT NULL::integer)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    run_result int;
    limit_clause text;
BEGIN
    -- Determine if a LIMIT clause should be applied
    IF max_rows_length IS NOT NULL THEN
        limit_clause := format('LIMIT %s', max_rows_length);
    ELSE
        limit_clause := '';
    END IF;

    EXECUTE format($a$
        CREATE SCHEMA IF NOT EXISTS %6$s;
        DROP TABLE IF EXISTS %6$s.%7$s CASCADE;
        %10$s;
        INSERT INTO %6$s.%7$s (%9$s) 
        SELECT * FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT * FROM %6$s.%7$s %11$s
        $b$) AS t(%8$s);
    $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name, table_def.cols_defs, table_def.cols_names, table_def.create_script, limit_clause);

END
$_$;


--
-- Name: dbclone_sp_sub_drop_helper_fns_from_remote_server(text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_drop_helper_fns_from_remote_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    run_result int;
BEGIN

    SELECT 1 INTO run_result
    FROM dblink(
        format('dbname=%s host=%s port=%s user=%s password=%s', source_dbname, host, port, username, passkey),
        $b$
            DROP FUNCTION IF EXISTS generate_table_create_script(text, text);
            DROP FUNCTION IF EXISTS get_table_column_type(information_schema.columns);
    $b$) AS t(result text);
    
END
$_$;


--
-- Name: dbclone_sp_sub_drop_related_indexes_in_local_server(text, text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.dbclone_sp_sub_drop_related_indexes_in_local_server(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    index_record RECORD;
BEGIN
    -- Clone Indexes
    FOR index_record IN
        SELECT schemaname, tablename, tablespace, indexname, indexdef
        FROM dblink(
            format('dbname=%s port=%s host=%s user=%s password=%s', source_dbname, port, host, username, passkey),
            $a$
            SELECT schemaname, tablename, tablespace, indexname, indexdef FROM pg_indexes
            WHERE schemaname !~ '^pg_' AND indexdef !~ '^CREATE UNIQUE INDEX'
        $a$) AS t( schemaname text, tablename text, tablespace text, indexname text, indexdef text)
    LOOP
        IF 
            (source_schema IS NOT NULL AND index_record.schemaname <> source_schema)
            OR 
            (source_table_name IS NOT NULL AND index_record.tablename !~ source_table_name)
        THEN
            CONTINUE;
        END IF;
        

        EXECUTE format('DROP INDEX IF EXISTS %I.%I CASCADE;', index_record.schemaname, index_record.indexname);

    END LOOP;

END
$_$;


--
-- Name: get_path_level(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_path_level(organ_path text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN (SELECT COUNT(*) FROM regexp_matches(organ_path, '[A-Z]+[0-9a-z]+', 'g'));
END;
$$;


--
-- Name: get_table_column_type_ii(information_schema.columns); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_table_column_type_ii(col information_schema.columns) RETURNS text
    LANGUAGE plpgsql
    AS $$
                                BEGIN
                                    IF col.data_type != 'ARRAY' THEN
                                        RETURN col.data_type;
                                    ELSE
                                        CASE col.udt_name
                                            -- WHEN '_text' THEN RETURN 'text[]';
                                            WHEN '_int4' THEN RETURN 'int[]';
                                            WHEN '_int2' THEN RETURN 'smallint[]';
                                            -- Add more cases as needed for other array types
                                            ELSE RETURN REPLACE(col.udt_name, '_', '') || '[]';  -- Default to the original data type for unknown array types
                                        END CASE;
                                    END IF;
                                END;
                                $$;


--
-- Name: migrate_table_data(text, text, text, text, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.migrate_table_data(source_host text, source_port text, source_db text, full_table_name text, condition text DEFAULT NULL::text, limit_count integer DEFAULT 1000) RETURNS void
    LANGUAGE plpgsql
    AS $_$
DECLARE
    schema_name TEXT := split_part(full_table_name, '.', 1);
    table_only TEXT := split_part(full_table_name, '.', 2);
    col_list TEXT;
    col_defs TEXT;
    fetch_query TEXT;
    insert_query TEXT;
    effective_limit integer;
BEGIN
    -- 1️⃣ دریافت لیست ستون‌ها
    SELECT string_agg(quote_ident(c.column_name), ', ')
    INTO col_list
    FROM information_schema.columns c
    WHERE c.table_schema = schema_name
      AND c.table_name = table_only;

    IF col_list IS NULL THEN
        RAISE EXCEPTION '❌ Table %.% not found in current database', schema_name, table_only;
    END IF;

    -- 2️⃣ دریافت تعریف ستون‌ها برای dblink
    SELECT string_agg(format('%I %s', c.column_name, c.data_type), ', ')
    INTO col_defs
    FROM information_schema.columns c
    WHERE c.table_schema = schema_name
      AND c.table_name = table_only;

    -- Enforce hard cap of 1000 on the effective limit
    IF limit_count IS NULL THEN
        effective_limit := 1000;
    ELSE
        effective_limit := LEAST(limit_count, 1000);
    END IF;

    -- 3️⃣ ساخت query برای دریافت داده از مبدا
    fetch_query := format(
        'SELECT %s FROM %I.%I %s %s',
        col_list,
        schema_name,
        table_only,
        CASE WHEN condition IS NOT NULL AND condition <> '' THEN 'WHERE ' || condition ELSE '' END,
        format('LIMIT %s', effective_limit)
    );

    -- 4️⃣ ساخت query برای درج داده‌ها از طریق dblink
    insert_query := format(
        $SQL$
        INSERT INTO %I.%I (%s)
        SELECT * FROM dblink(
            'dbname=%s host=%s port=%s user=dbreader password=fW8bDniM8xvo25yM6x',
            %L
        ) AS t(%s);
        $SQL$,
        schema_name,
        table_only,
        col_list,
        source_db,
        source_host,
        source_port,
        fetch_query,
        col_defs
    );

    -- 5️⃣ اجرای کوئری نهایی
    EXECUTE insert_query;

    RAISE NOTICE '✅ Data migrated successfully from %:%/% to %.%',
        source_host, source_port, source_db, schema_name, table_only;

END;
$_$;


--
-- Name: path_get_level(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.path_get_level(path text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    level integer;
BEGIN
    -- Check if the path is NULL
    IF path IS NULL THEN
        RETURN NULL;
    END IF;

    -- Using a regular expression to extract parts
    level := (SELECT COUNT(*) FROM regexp_matches(path, '[A-Z]+[0-9a-z]+', 'g'));

    RETURN level;
END;
$$;


--
-- Name: path_get_top_parent(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.path_get_top_parent(path text, index integer) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    part text;
    parts text[] := '{}';
    parts_length integer;
BEGIN
    IF path IS NULL THEN
        RETURN NULL;
    END IF;

    -- Using a loop to concatenate matched parts
    FOR part IN SELECT unnest(regexp_matches(path, '[A-Z]+[0-9a-z]+', 'g')) LOOP
        parts := array_append(parts, part);
    END LOOP;

    parts_length := array_length(parts, 1);  -- Get the length of the array

    -- Check if the index is within bounds
    IF index > 0 AND index < parts_length THEN
        -- Concatenate the parts up to the specified index
        RETURN array_to_string(parts[1:parts_length-index], '');
    ELSE
        RETURN parts[1];
    END IF;
END;
$$;


--
-- Name: rand_id(character, integer, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rand_id(seperator character DEFAULT '.'::bpchar, randlength integer DEFAULT 3, bais bigint DEFAULT 0) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    num bigint := FLOOR(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'))*100000) + bais;
    base36 text := '0123456789abcdefghijklmnopqrstuvwxyz';
    random_part TEXT := substr(md5(random()::text || clock_timestamp()::text), 1, randlength);
    result text := '';
    quotient integer;
BEGIN
WHILE num > 0 LOOP
    quotient := num % 36;
    result := substr(base36, quotient + 1, 1) || result;
    num := num / 36;
END LOOP;
RETURN lower(result || seperator || random_part);
END;
$$;


--
-- Name: server_db_clone_ii(text, text, text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.server_db_clone_ii(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text, IN target_type text DEFAULT NULL::text)
    LANGUAGE plpgsql
    AS $_$
DECLARE
    table_record text;
    db_table_list text[];
    table_cols_list text;
    tbl_name text;
    tbl_schema text;
    column_defs text;
BEGIN
        
    IF target_type IS NULL OR target_type='BASE TABLE' THEN
        CREATE TABLE IF NOT EXISTS backup_logs(
            row_id bigserial PRIMARY key,
            cr timestamp with time zone NOT NULL DEFAULT now(),
            host text,
            user_name text,
            db_name text,
            schema_name text,
            table_name text,
            params jsonb
        );
    END IF;

    -- Retrieve the list of tables from the source database
    EXECUTE format(
        $a$
        SELECT array_agg(table_name || '.' || table_schema)
        FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
            SELECT table_name, table_schema
            FROM information_schema.tables
            WHERE table_type='BASE TABLE' AND table_schema !~ '^pg_' AND table_schema != 'information_schema'
        $b$) AS t(table_name text, table_schema text);
        $a$, host, port, source_dbname, username, passkey)
    INTO db_table_list;

    -- Check if db_table_list is null
    IF db_table_list IS NULL THEN
        RAISE NOTICE 'No tables found in the source database.';
        RETURN;
    END IF;

    -- Loop through tables in the source database
    FOREACH table_record IN ARRAY db_table_list
    LOOP
        tbl_name := split_part(table_record, '.', 1);
        tbl_schema := split_part(table_record, '.', 2);

        IF 
            (source_schema IS NOT NULL AND tbl_schema <> source_schema)
            OR 
            (source_table_name IS NOT NULL AND tbl_name !~ source_table_name)
        THEN
            CONTINUE;
        END IF;

        -- Retrieve column definitions for the current table
        EXECUTE format($a$
            SELECT 
                string_agg(column_definition, ', ' ORDER BY ordinal_position) 
            FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
                DO $do$ 
                BEGIN 
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_proc
                        WHERE proname = 'get_table_column_type'
                    ) THEN
                        -- Create the function if it doesn't exist
                        CREATE OR REPLACE FUNCTION get_table_column_type(col information_schema.columns)
                        RETURNS text
                        LANGUAGE plpgsql
                        AS $c$
                        BEGIN
                            IF col.data_type != 'ARRAY' THEN
                                RETURN col.data_type;
                            ELSE
                                CASE col.udt_name
                                    WHEN '_text' THEN RETURN 'text[]';
                                    WHEN '_int4' THEN RETURN 'int[]';
                                    WHEN '_int2' THEN RETURN 'smallint[]';
                                    -- Add more cases as needed for other array types
                                    ELSE RETURN col.data_type;  -- Default to the original data type for unknown array types
                                END CASE;
                            END IF;
                        END;
                        $c$;
                    END IF;
                END $do$;

                SELECT 
                    table_name, 
                    ordinal_position, 
                    '"' || column_name || '" ' || get_table_column_type(t1) || 
                        COALESCE('(' || character_maximum_length || ')', '') AS column_definition
                FROM 
                    information_schema.columns t1
                WHERE 
                    table_schema = '%6$s'
                    AND table_name = '%7$s'
            $b$) AS t(
                table_name name,
                ordinal_position int,
                column_definition text
            );
        $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name)
        INTO table_cols_list;

        -- Now, you can use the create_table_script variable as needed.
        RAISE NOTICE 'Generated script: %', table_cols_list;

        IF target_type IS NULL OR target_type='BASE TABLE' THEN
            EXECUTE format($a$
                CREATE SCHEMA IF NOT EXISTS %6$s;
                DROP TABLE IF EXISTS %6$s.%7$s;
                CREATE TABLE %6$s.%7$s AS SELECT * 
                FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
                    SELECT * FROM %6$s.%7$s
                $b$) AS t(%8$s);
            $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name, table_cols_list);
            
            INSERT INTO backup_logs(host, user_name, db_name, schema_name, table_name, params) 
            VALUES (host, username, source_dbname, tbl_schema, tbl_name, 
                jsonb_build_object('source_dbname', source_dbname, 'source_schema', source_schema, 'source_table_name', source_table_name)
            );
        END IF;

        IF target_type='MATERIALIZED VIEW' THEN
            EXECUTE format($a$
                CREATE SCHEMA IF NOT EXISTS %6$s;
                DROP MATERIALIZED VIEW IF EXISTS %6$s.%7$s;
                CREATE MATERIALIZED VIEW %6$s.%7$s AS SELECT * 
                FROM dblink('dbname=%3$s port=%2$s host=%1$s user=%4$s password=%5$s', $b$
                    SELECT * FROM %6$s.%7$s
                $b$) AS t(%8$s) WITH DATA;
            $a$, host, port, source_dbname, username, passkey, tbl_schema, tbl_name, table_cols_list);
        END IF;

    END LOOP;
END
$_$;


--
-- Name: server_db_clone_iii(text, text, text, text, text, text, text, boolean, boolean, boolean, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.server_db_clone_iii(IN host text, IN port text, IN username text, IN passkey text, IN source_dbname text, IN source_schema text DEFAULT NULL::text, IN source_table_name text DEFAULT NULL::text, IN to_materialized boolean DEFAULT false, IN include_views boolean DEFAULT true, IN include_indexes boolean DEFAULT false, IN max_rows_length integer DEFAULT NULL::integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    table_record text;
    db_table_list text[];
    table_def RECORD;
    tbl_name text;
    tbl_schema text;
BEGIN

    CALL public.dbclone_sp_sub_create_log_table();

    -- SELECT 
    --     public.dbclone_fn_sub_get_db_tables_list(host, port, username, passkey, source_dbname, 'BASE TABLE')
    -- INTO db_table_list;
    db_table_list := public.dbclone_fn_sub_get_db_tables_list(host, port, username, passkey, source_dbname, 'BASE TABLE');

    -- Check if db_table_list is null
    IF db_table_list IS NULL THEN
        RAISE NOTICE 'No tables found in the source database.';
        RETURN;
    END IF;


    CALL public.dbclone_sp_sub_drop_related_indexes_in_local_server(host, port, username, passkey, source_dbname, source_schema, source_table_name);


    CALL public.dbclone_sp_sub_clone_all_type_fns_from_remote_server(host, port, username, passkey, source_dbname, source_schema);

    CALL public.dbclone_sp_sub_clone_related_sequences_from_remote_server(host, port, username, passkey, source_dbname, source_schema, source_table_name);


    -- Loop through tables in the source database
    FOREACH table_record IN ARRAY db_table_list
        LOOP
            tbl_name := split_part(table_record, '.', 1);
            tbl_schema := split_part(table_record, '.', 2);

            IF 
                (source_schema IS NOT NULL AND tbl_schema <> source_schema)
                OR 
                (source_table_name IS NOT NULL AND tbl_name !~ source_table_name)
            THEN
                CONTINUE;
            END IF;

            CALL public.dbclone_sp_sub_add_helper_fns_to_remote_server(host, port, username, passkey, source_dbname);

            table_def := public.dbclone_fn_sub_get_table_def(host, port, username, passkey, source_dbname, tbl_name, tbl_schema);

            CALL public.dbclone_sp_sub_drop_helper_fns_from_remote_server(host, port, username, passkey, source_dbname);
            -- Retrieve column definitions for the current table
            

            -- RAISE NOTICE 'No action 3.';
            -- RETURN;

            -- Now, you can use the create_table_script variable as needed.
            RAISE NOTICE 'Generated script: %', table_def.cols_defs;

            IF to_materialized THEN
                CALL public.dbclone_sp_sub_create_materialized_view_from_table_def_record(host, port, username, passkey, tbl_schema, tbl_name, table_def);
            ELSE
                CALL public.dbclone_sp_sub_create_table_and_clone_data(host, port, username, passkey, source_dbname, tbl_schema, tbl_name, table_def, max_rows_length);
            END IF;

            CALL public.dbclone_sp_sub_add_log_to_backup_logs(host, port, username, source_dbname, tbl_schema, tbl_name, source_schema, source_table_name, to_materialized);

    END LOOP;


    IF include_views THEN
        CALL public.dbclone_sp_sub_clone_related_views_from_remote_server(host, port, username, passkey, source_dbname, source_schema, source_table_name);
    END IF;


    IF include_indexes THEN
        CALL public.dbclone_sp_sub_clone_related_indexes_from_remote_server(host, port, username, passkey, source_dbname, source_schema, source_table_name);
    END IF;


END
$$;


--
-- Name: sync_upro_person_organ_profiles(text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.sync_upro_person_organ_profiles(IN connection_string text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    query_result text;
BEGIN

    CALL sync_upro_person_organ_profiles_school_personel(connection_string);
    RAISE NOTICE 'upro.person_organ_profiles school personel is sync.';

    CALL sync_upro_person_organ_profiles_school_students(connection_string);
    RAISE NOTICE 'upro.person_organ_profiles school students is sync.';

    INSERT INTO uptodate_logs(branch) VALUES ('upro_person_organ_profiles');
    RAISE NOTICE 'ALL IS DONE.';

END
$$;


--
-- Name: sync_upro_person_organ_profiles_diff(); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.sync_upro_person_organ_profiles_diff()
    LANGUAGE plpgsql
    AS $_$
DECLARE
    query_result text;
BEGIN

    INSERT INTO upro.person_organ_profiles(
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    )
    SELECT 
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    FROM dblink('dbname=base_entity_uptodate', $b$
        SELECT 
            up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
        FROM upro_n.person_organ_profiles_diff
    $b$) AS t(
        up_by text, up_ip text, pr_rand_id text, or_rand_id text, or_path text[],
        start_date date, end_date date, branch text, meta jsonb, status smallint
    );

    INSERT INTO uptodate_logs(branch) VALUES ('upro_person_organ_profiles');
    RAISE NOTICE 'ALL IS DONE.';

END
$_$;


--
-- Name: sync_upro_person_organ_profiles_school_personel(text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.sync_upro_person_organ_profiles_school_personel(IN connection_string text)
    LANGUAGE plpgsql
    AS $_$
BEGIN

    -- 4.2 run in 137 base_entity
    DELETE FROM upro.person_organ_profiles WHERE branch IN (
        'roles.admin', 'roles.staff', 'roles.teacher', 'roles.mvn-amoozesh', 'roles.mvn-parvaresh', 'roles.mvn-ejra',
        'roles.mvn-fanavari', 'roles.mvn-omomi', 'roles.mvn-fanni', 'roles.mshvr', 'roles.mrghb-slmt'
    );
    INSERT INTO upro.person_organ_profiles(
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    )
    SELECT 
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    FROM dblink(connection_string, $b$
        SELECT 
            up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
        FROM upro_n.person_organ_profiles WHERE branch IN (
            'roles.admin', 'roles.staff', 'roles.teacher', 'roles.mvn-amoozesh', 'roles.mvn-parvaresh', 'roles.mvn-ejra',
            'roles.mvn-fanavari', 'roles.mvn-omomi', 'roles.mvn-fanni', 'roles.mshvr', 'roles.mrghb-slmt'
        )
    $b$) AS t(
        up_by text, up_ip text, pr_rand_id text, or_rand_id text, or_path text[],
        start_date date, end_date date, branch text, meta jsonb, status smallint
    );
    -- INSERT 0 1624753 Query returned successfully in 1 min 24 secs.
END
$_$;


--
-- Name: sync_upro_person_organ_profiles_school_students(text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.sync_upro_person_organ_profiles_school_students(IN connection_string text)
    LANGUAGE plpgsql
    AS $_$
BEGIN


    -- wait 3 times duration of above query
    -- 4.3 run in 137 base_entity
    DELETE FROM upro.person_organ_profiles WHERE branch='roles.student';
    INSERT INTO upro.person_organ_profiles(
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    )
    SELECT 
        up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
    FROM dblink(connection_string, $b$
        SELECT
            up_by, up_ip, pr_rand_id, or_rand_id, or_path, start_date, end_date, branch, meta, status
        FROM upro_n.person_organ_profiles WHERE branch='roles.student'
    $b$) AS t(
        up_by text, up_ip text, pr_rand_id text, or_rand_id text, or_path text[],
        start_date date, end_date date, branch text, meta jsonb, status smallint
    );
    -- INSERT 0 16586249 Query returned successfully in 12 min 7 secs.

END
$_$;


--
-- Name: transfer_data_to_develop(text, text, text, text, text, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.transfer_data_to_develop(IN _table_key text, IN _host text, IN _port text, IN _dbname text, IN _username text, IN _password text)
    LANGUAGE plpgsql
    AS $_$
BEGIN

EXECUTE format($SQL$

    DROP VIEW IF EXISTS unu.view_%1$s_base_stages;
    DROP TABLE IF EXISTS unu.%1$s_base;
    DROP TABLE IF EXISTS unu.%1$s_stages;
    DROP TABLE IF EXISTS unu.%1$s_process;
    DROP TABLE IF EXISTS unu.%1$s_base_history;

    SELECT unu.create_table('%1$s');

    ---------------------------------------------------------
    -- BASE
    ---------------------------------------------------------
    INSERT INTO unu.%1$s_base
    (rand_id, cr, rev_seq, up, proc_row_id, proc_rand_id, nu_id, 
     cr_by_id, about_id, to_id, implement_id, organ_id, status, 
     st_by_id, st_up, tag)
    SELECT rand_id, cr, rev_seq, up, proc_row_id, proc_rand_id, nu_id,
           cr_by_id, about_id, to_id, implement_id, organ_id, status,
           st_by_id, st_up, tag
    FROM dblink(
        'host=%2$s port=%3$s dbname=%4$s user=%5$s password=%6$s',
        $$SELECT 
            rand_id, cr, rev_seq, up, proc_row_id, proc_rand_id, nu_id,
            cr_by_id, about_id, to_id, implement_id, organ_id, status, 
            st_by_id, st_up, tag
        FROM unu.%1$s_base limit 1000 
        
        $$
    ) AS t(
        rand_id text, cr timestamp, rev_seq smallint, up timestamp, proc_row_id bigint,
        proc_rand_id text, nu_id text, cr_by_id text, about_id text, to_id text,
        implement_id text, organ_id text, status smallint, st_by_id text,
        st_up timestamp, tag text
    );

    ---------------------------------------------------------
    -- PROCESS
    ---------------------------------------------------------
    INSERT INTO unu.%1$s_process
    (rand_id, cr, rev_seq, up, cr_by_id, implement_id, status, st_by_id, st_up, tag, about_id)
    SELECT rand_id, cr, rev_seq, up, cr_by_id, implement_id, status,
           st_by_id, st_up, tag, about_id
    FROM dblink(
        'host=%2$s port=%3$s dbname=%4$s user=%5$s password=%6$s',
        $$SELECT 
            t1.rand_id, t1.cr, t1.rev_seq, t1.up, t1.cr_by_id, t1.implement_id,
            t1.status, t1.st_by_id, t1.st_up, t1.tag, t1.about_id
        FROM unu.%1$s_process t1
        WHERE EXISTS(
            SELECT 1
            FROM unu.%1$s_base t2
            WHERE t2.proc_rand_id = t1.rand_id 
        )
        $$
    ) AS t(
        rand_id text, cr timestamp, rev_seq smallint, up timestamp, cr_by_id text,
        implement_id text, status smallint, st_by_id text, st_up timestamp,
        tag text, about_id text
    );

    ---------------------------------------------------------
    -- STAGES
    ---------------------------------------------------------
    INSERT INTO unu.%1$s_stages
    (base_row_id, base_rand_id, rev_seq, up, stage_id, stage_data)
    SELECT base_row_id, base_rand_id, rev_seq, up, stage_id, stage_data
    FROM dblink(
        'host=%2$s port=%3$s dbname=%4$s user=%5$s password=%6$s',
        $$SELECT 
            t1.base_row_id, t1.base_rand_id, t1.rev_seq, t1.up, 
            t1.stage_id, t1.stage_data
        FROM unu.%1$s_stages t1
        WHERE EXISTS(
            SELECT 1
            FROM unu.%1$s_base t2
            WHERE t2.rand_id = t1.base_rand_id 
            
        )
        $$
    ) AS t(
        base_row_id bigint, base_rand_id text, rev_seq smallint, up timestamp, 
        stage_id text, stage_data jsonb
    );

    ---------------------------------------------------------
    -- PERMISSIONS
    ---------------------------------------------------------

    -- STAGES
    REVOKE ALL ON TABLE unu.%1$s_stages FROM dbmaster;
    REVOKE ALL ON TABLE unu.%1$s_stages FROM dbreader;
    GRANT INSERT, DELETE, SELECT, UPDATE ON TABLE unu.%1$s_stages TO dbmaster;
    GRANT SELECT ON TABLE unu.%1$s_stages TO dbreader;
    GRANT ALL ON SEQUENCE unu.%1$s_stages_row_id_seq TO dbmaster;

    -- BASE
    REVOKE ALL ON TABLE unu.%1$s_base FROM dbmaster;
    REVOKE ALL ON TABLE unu.%1$s_base FROM dbreader;
    GRANT INSERT, DELETE, SELECT, UPDATE ON TABLE unu.%1$s_base TO dbmaster;
    GRANT SELECT ON TABLE unu.%1$s_base TO dbreader;
    GRANT ALL ON SEQUENCE unu.%1$s_base_row_id_seq TO dbmaster;

    -- PROCESS
    REVOKE ALL ON TABLE unu.%1$s_process FROM dbmaster;
    REVOKE ALL ON TABLE unu.%1$s_process FROM dbreader;
    GRANT INSERT, DELETE, SELECT, UPDATE ON TABLE unu.%1$s_process TO dbmaster;
    GRANT SELECT ON TABLE unu.%1$s_process TO dbreader;
    GRANT ALL ON SEQUENCE unu.%1$s_process_row_id_seq TO dbmaster;

    -- VIEW
    GRANT SELECT ON TABLE unu.view_%1$s_base_stages TO dbmaster;
    GRANT SELECT ON TABLE unu.view_%1$s_base_stages TO dbreader;

$SQL$,
_table_key,
_host,
_port,
_dbname,
_username,
_password);

END;
$_$;


--
-- Name: update_up_time(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_up_time() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.up = now();
    NEW.rev_seq = NEW.rev_seq + 1;
    RETURN NEW;
END;
$$;


--
-- Name: coding_sheet_row_id_seq; Type: SEQUENCE; Schema: dic; Owner: -
--

CREATE SEQUENCE dic.coding_sheet_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: coding_sheet; Type: TABLE; Schema: dic; Owner: -
--

CREATE TABLE dic.coding_sheet (
    row_id integer DEFAULT nextval('dic.coding_sheet_row_id_seq'::regclass) NOT NULL,
    rand_id character varying(64),
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    entity character varying(128),
    scope character varying(128),
    prop_measure_level character varying(32),
    prop_name character varying(128),
    prop_title character varying(256),
    prop_value_code character varying(32),
    prop_value_title character varying(256),
    prop_value_freq bigint
);


--
-- Name: general_packs_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.general_packs_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: general_packs; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.general_packs (
    row_id bigint DEFAULT nextval('entity.general_packs_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    pr_row_id bigint,
    pr_rand_id text,
    status smallint DEFAULT 1,
    meta jsonb,
    path text[],
    units jsonb DEFAULT '[]'::jsonb NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: ir_organ_class_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.ir_organ_class_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ir_organ_class; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.ir_organ_class (
    row_id bigint DEFAULT nextval('entity.ir_organ_class_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now(),
    rev_seq smallint DEFAULT 1,
    up timestamp with time zone DEFAULT now(),
    status smallint DEFAULT 1,
    name text,
    path text[],
    or_rand_id text,
    or_path text[],
    meta jsonb
);


--
-- Name: ir_organ_classview; Type: VIEW; Schema: entity; Owner: -
--

CREATE VIEW entity.ir_organ_classview AS
 SELECT row_id AS rowid,
    rand_id AS randid,
    cr AS createdat,
    rev_seq AS revisionsequence,
    up AS updatedat,
    status,
    name,
    path,
    or_rand_id AS orrandid,
    or_path AS orpath,
    meta
   FROM entity.ir_organ_class t;


--
-- Name: ir_organs_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.ir_organs_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ir_organs; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.ir_organs (
    row_id bigint DEFAULT nextval('entity.ir_organs_row_id_seq'::regclass) NOT NULL,
    rand_id text NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    name text,
    path text[],
    meta jsonb,
    sida jsonb,
    local_id text,
    hrm jsonb,
    sida2 jsonb
);


--
-- Name: ir_organs_financial; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.ir_organs_financial (
    row_id bigint NOT NULL,
    rand_id text NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    path text[],
    key text,
    value text
);


--
-- Name: ir_organs_financial_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.ir_organs_financial_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ir_organs_financial_row_id_seq; Type: SEQUENCE OWNED BY; Schema: entity; Owner: -
--

ALTER SEQUENCE entity.ir_organs_financial_row_id_seq OWNED BY entity.ir_organs_financial.row_id;


--
-- Name: ir_roles; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.ir_roles (
    rand_id text NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    start_date date,
    end_date date,
    name text NOT NULL,
    title text,
    path text[],
    branch text,
    meta jsonb,
    scope text NOT NULL,
    row_id bigint NOT NULL
);


--
-- Name: ir_roles_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.ir_roles_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ir_roles_row_id_seq1; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.ir_roles_row_id_seq1
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ir_roles_row_id_seq1; Type: SEQUENCE OWNED BY; Schema: entity; Owner: -
--

ALTER SEQUENCE entity.ir_roles_row_id_seq1 OWNED BY entity.ir_roles.row_id;


--
-- Name: packs_row_id_seq1; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.packs_row_id_seq1
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: packs; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.packs (
    row_id bigint DEFAULT nextval('entity.packs_row_id_seq1'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    pr_row_id bigint,
    pr_rand_id text,
    status smallint DEFAULT 1,
    meta jsonb,
    path text[],
    units jsonb DEFAULT '[]'::jsonb NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    ac jsonb
);


--
-- Name: packs_config_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.packs_config_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: packs_config; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.packs_config (
    row_id bigint DEFAULT nextval('entity.packs_config_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    pack text[],
    config jsonb,
    status smallint DEFAULT 1,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1,
    report jsonb DEFAULT '{}'::jsonb,
    cartable jsonb DEFAULT '{}'::jsonb
);


--
-- Name: persons_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons (
    row_id bigint DEFAULT nextval('entity.persons_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    natname character varying(24),
    natcode text NOT NULL,
    fname text,
    lname text,
    father_name text,
    source text,
    alt_rand_id character varying(64),
    status smallint DEFAULT 1 NOT NULL
);


--
-- Name: persons_contacts_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_contacts_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons_contacts; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons_contacts (
    row_id bigint DEFAULT nextval('entity.persons_contacts_row_id_seq'::regclass) NOT NULL,
    rand_id text NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    type text NOT NULL,
    value text NOT NULL,
    isverif boolean,
    status smallint DEFAULT 1 NOT NULL,
    pr_rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: persons_homo_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_homo_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons_homo; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons_homo (
    row_id bigint DEFAULT nextval('entity.persons_homo_row_id_seq'::regclass) NOT NULL,
    rand_id text NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    gender character varying(1),
    birth_date date,
    birth_meta jsonb,
    status smallint DEFAULT 1 NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: persons_profession_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_profession_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons_profession; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons_profession (
    row_id bigint DEFAULT nextval('entity.persons_profession_row_id_seq'::regclass) NOT NULL,
    rand_id text NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    meta jsonb,
    status smallint DEFAULT 1 NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: person_data_view; Type: VIEW; Schema: entity; Owner: -
--

CREATE VIEW entity.person_data_view AS
 SELECT persons.rand_id,
    persons.natcode,
    persons.natname,
    persons.fname,
    persons.lname,
    persons.father_name,
    persons_contacts.value AS cellphone,
    t4.birth_date,
    t4.birth_meta,
    (t3.meta ->> 'type'::text) AS profession,
    t4.gender
   FROM (((entity.persons
     LEFT JOIN entity.persons_contacts ON (((persons.rand_id = persons_contacts.rand_id) AND (persons_contacts.type = 'cellphone'::text))))
     LEFT JOIN entity.persons_profession t3 ON ((persons.rand_id = t3.rand_id)))
     LEFT JOIN entity.persons_homo t4 ON ((persons.rand_id = t4.rand_id)));


--
-- Name: personerfan; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.personerfan (
    natcode text,
    local_id text,
    rand_id text,
    or_rand_id text,
    or_path text[]
);


--
-- Name: persons_addresses_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_addresses_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons_addresses; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons_addresses (
    row_id bigint DEFAULT nextval('entity.persons_addresses_row_id_seq'::regclass) NOT NULL,
    pr_rand_id text NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    cr timestamp with time zone DEFAULT now(),
    up timestamp with time zone DEFAULT now() NOT NULL,
    type text NOT NULL,
    address text NOT NULL,
    postcode text NOT NULL,
    phone_number text,
    isverif boolean
);


--
-- Name: persons_family_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.persons_family_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: persons_family; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.persons_family (
    row_id bigint DEFAULT nextval('entity.persons_family_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    rev_seq smallint DEFAULT 1,
    cr timestamp with time zone DEFAULT now(),
    up timestamp with time zone DEFAULT now(),
    family_rand_id text,
    relationship text,
    meta jsonb,
    status smallint DEFAULT 1 NOT NULL
);


--
-- Name: personsview; Type: VIEW; Schema: entity; Owner: -
--

CREATE VIEW entity.personsview AS
 SELECT row_id AS rowid,
    rand_id AS randid,
    cr AS createdat,
    up AS updatedat,
    rev_seq AS revisionsequence,
    natname AS nationalname,
    natcode AS nationalcode,
    fname AS firstname,
    lname AS lastname,
    father_name AS fathername,
    source,
    alt_rand_id AS altrandid,
    status
   FROM entity.persons p;


--
-- Name: units_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.units_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: units; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.units (
    row_id bigint DEFAULT nextval('entity.units_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    pr_row_id bigint,
    pr_rand_id text,
    status smallint DEFAULT 1 NOT NULL,
    content jsonb DEFAULT '{}'::jsonb,
    meta jsonb,
    path text[],
    version text DEFAULT public.rand_id(),
    rev_seq smallint DEFAULT 1 NOT NULL
);


--
-- Name: units_branch_row_id_seq; Type: SEQUENCE; Schema: entity; Owner: -
--

CREATE SEQUENCE entity.units_branch_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: units_branch; Type: TABLE; Schema: entity; Owner: -
--

CREATE TABLE entity.units_branch (
    row_id bigint DEFAULT nextval('entity.units_branch_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    nu_rand_id text,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    pr_rand_id text,
    status smallint DEFAULT 1 NOT NULL,
    content jsonb,
    meta jsonb,
    version text,
    rev_seq smallint DEFAULT 1 NOT NULL
);


--
-- Name: bkfv14_eblaghformoalemnemone_row_id_seq; Type: SEQUENCE; Schema: hrm; Owner: -
--

CREATE SEQUENCE hrm.bkfv14_eblaghformoalemnemone_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bkfv14_eblaghformoalemnemone; Type: TABLE; Schema: hrm; Owner: -
--

CREATE TABLE hrm.bkfv14_eblaghformoalemnemone (
    row_id bigint DEFAULT nextval('hrm.bkfv14_eblaghformoalemnemone_row_id_seq'::regclass) NOT NULL,
    empt1_employees_id text,
    empt1_employees_name text,
    empt1_employees_lastname text,
    empt1_employees_nationalid text,
    orgt1_orgunits_code text,
    orgt1_orgunits_desc text,
    bkft3_teachinghourtype_pkey text,
    bkft3_teachinghourtype_description text,
    bkft2_significationdetail_hours text,
    orgt3_orgposition_desc text,
    orgt3_orgposition_code text,
    orgt1_orgunits_code_main text,
    orgt1_orgunits_desc_main text,
    bkft2_significationdetail_salarycondition text,
    pr_rand_id text,
    or_path text,
    or_main_path text,
    regioncode text,
    orgt46_unitattribute_code text,
    orgt46_unitattribute_desc text,
    schoolgendercode text,
    schoolgendervalue text,
    pubt7_educationalperiod_code text,
    pubt7_educationalperiod_desc text,
    bkft86_supervisor_pkey text,
    meta jsonb,
    orgt39_runtypeeduunit_pkey text
);


--
-- Name: empv48_employeeorgposition_row_id_seq1; Type: SEQUENCE; Schema: hrm; Owner: -
--

CREATE SEQUENCE hrm.empv48_employeeorgposition_row_id_seq1
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: empv48_employeeorgposition; Type: TABLE; Schema: hrm; Owner: -
--

CREATE TABLE hrm.empv48_employeeorgposition (
    row_id bigint DEFAULT nextval('hrm.empv48_employeeorgposition_row_id_seq1'::regclass) NOT NULL,
    "EMPT1_Employees_ID" text,
    "EMPT1_Employees_Name" text,
    "EMPT1_Employees_LastName" text,
    "EMPT1_Employees_NationalID" text,
    "ORGT3_OrgPosition_Code" bigint,
    "ORGT3_OrgPosition_Desc" text,
    "ORGT21_JobFields_Code" bigint,
    "ORGT21_JobFields_Desc" text,
    "ORGT21_JobFields_IsEducational" text,
    "UnitNotes" text,
    "UnitDesc" text,
    "ORGT1_OrgUnits_LevelNo" bigint,
    "ORGT21_JobFields_PKey" bigint,
    "SchoolNotes" text,
    "SchoolDesc" text,
    "ORGT42_OrgChartStructure_Desc" text,
    "ORGT42_OrgChartStructure_Pkey" text,
    "ORGT18_OrgType_Code" bigint,
    "ORGT18_OrgType_Desc" text,
    "EMPT1_Employees_BirthDate" text,
    "EMPT1_Employees_FatherName" text,
    "EMPT1_Employees_BirthCertificateSeri" text,
    "EMPT1_Employees_BirthCertificateRadif" text,
    "EMPT1_Employees_BirthCertificateSerial" text,
    "EMPT1_Employees_Sabtahval" text,
    "PUBT1_GeographicAreas_BirthPlace" text,
    "PUBT1_GeographicAreas_IssuePlace" text,
    "ORGT23_OrgStructureType_Code" text
);


--
-- Name: organ_app_profiles_row_id_seq; Type: SEQUENCE; Schema: orpro; Owner: -
--

CREATE SEQUENCE orpro.organ_app_profiles_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: organ_app_profiles; Type: TABLE; Schema: orpro; Owner: -
--

CREATE TABLE orpro.organ_app_profiles (
    row_id bigint DEFAULT nextval('orpro.organ_app_profiles_row_id_seq'::regclass) NOT NULL,
    cr timestamp with time zone DEFAULT now(),
    rev_seq smallint DEFAULT 1,
    up timestamp with time zone DEFAULT now(),
    app_name text NOT NULL,
    service text[] NOT NULL,
    or_rand_id text NOT NULL,
    or_path text[] NOT NULL,
    meta jsonb,
    status smallint DEFAULT 1 NOT NULL
);


--
-- Name: backup_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_logs (
    row_id bigint NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    host text,
    user_name text,
    db_name text,
    schema_name text,
    table_name text,
    params jsonb
);


--
-- Name: backup_logs_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.backup_logs_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: backup_logs_row_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.backup_logs_row_id_seq OWNED BY public.backup_logs.row_id;


--
-- Name: medu_courses_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.medu_courses_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: medu_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medu_courses (
    row_id bigint DEFAULT nextval('public.medu_courses_row_id_seq'::regclass) NOT NULL,
    cr timestamp with time zone DEFAULT now(),
    rev_seq smallint DEFAULT 1,
    up timestamp with time zone DEFAULT now(),
    id bigint,
    stagetype_id bigint,
    stage_title text,
    major_id bigint,
    major_title text,
    gradetype_id bigint,
    grade_title text,
    course_id bigint,
    course_title text,
    coursetype_id bigint
);


--
-- Name: uptodate_logs_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.uptodate_logs_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: uptodate_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.uptodate_logs (
    row_id bigint DEFAULT nextval('public.uptodate_logs_row_id_seq'::regclass) NOT NULL,
    cr timestamp with time zone DEFAULT now() NOT NULL,
    branch text
);


--
-- Name: user_groups_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_groups_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_groups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_groups (
    row_id bigint DEFAULT nextval('public.user_groups_row_id_seq'::regclass) NOT NULL,
    rand_id text,
    cr timestamp with time zone DEFAULT now(),
    rev_seq smallint DEFAULT 1,
    up timestamp with time zone DEFAULT now(),
    status smallint DEFAULT 1,
    name text,
    path text[],
    stack text[],
    meta jsonb
);


--
-- Name: students; Type: TABLE; Schema: totalschool_dbo; Owner: -
--

CREATE TABLE totalschool_dbo.students (
    id text NOT NULL,
    danastudentcode text,
    nationalcode text NOT NULL,
    firstname text,
    lastname text,
    fathername text,
    idno text,
    issueplace text,
    sabtplacecode text,
    birthdate text,
    birthplace text,
    sextype_id text,
    serialid text,
    seritype_id text,
    radifid text,
    entrancetimeyeartype_id text,
    state_id text,
    region_id text,
    school_id text,
    stagetype_id text,
    gradetype_id text,
    major_id text,
    classroom_id text,
    timeyeartype_id text,
    timedoretype_id text,
    studenttype_id text,
    studentstatetype_id text,
    jaheshirahnamaee text,
    nationalitytype_id text,
    religiontype_id text,
    mazhabtype_id text,
    familystatetype_id text,
    fathermadraktype_id text,
    fatherjobtype_id text,
    mothermadraktype_id text,
    motherjobtype_id text,
    bodystatetype_id text,
    lefthand text,
    seektype_id text,
    soldierstatetype_id text,
    marriagestatetype_id text,
    housestatetype_id text,
    homeaddress text,
    homepostalcode text,
    hometelephone text,
    fathermobilenumber text,
    mothermobilenumber text,
    studentmobilenumber text,
    studentemailaddress text,
    mothername text,
    motherlastname text,
    fathernationalcode text,
    mothernationalcode text,
    othernationalcode text,
    fatheremailaddress text,
    motheremailaddress text,
    recordrowversion text,
    sarparast text,
    fatheridno text,
    fatherissueplace text,
    fatherbirthdate text,
    motherbirthdate text,
    otherbirthdate text,
    studentmobilegoverment text,
    fatherworkaddress text,
    motherworkaddress text,
    fatherinsurancenumber text,
    motherinsurancenumber text
);


--
-- Name: person_organ_profiles_base_row_id_seq; Type: SEQUENCE; Schema: upro; Owner: -
--

CREATE SEQUENCE upro.person_organ_profiles_base_row_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: person_organ_profiles; Type: TABLE; Schema: upro; Owner: -
--

CREATE TABLE upro.person_organ_profiles (
    row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
    pr_rand_id text,
    or_rand_id text,
    or_path text[],
    status smallint DEFAULT 1,
    start_date date,
    end_date date,
    part_key character varying(24),
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    up_by character varying(64) DEFAULT 'no'::character varying NOT NULL,
    up_ip character varying(16) DEFAULT 'no'::character varying NOT NULL,
    branch text NOT NULL,
    meta jsonb
);


--
-- Name: person_organ_profiles_base; Type: TABLE; Schema: upro; Owner: -
--

CREATE TABLE upro.person_organ_profiles_base (
    row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
    pr_rand_id text,
    or_rand_id text,
    or_path text[],
    status smallint DEFAULT 1,
    start_date date,
    end_date date,
    part_key character varying(24)
);


--
-- Name: person_organ_profiles_part; Type: TABLE; Schema: upro; Owner: -
--

CREATE TABLE upro.person_organ_profiles_part (
    row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
    pr_rand_id text,
    or_rand_id text,
    or_path text[],
    status smallint DEFAULT 1,
    start_date date,
    end_date date,
    part_key character varying(24),
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    branch text NOT NULL,
    meta jsonb
);


--
-- Name: person_organ_profiles_part1; Type: TABLE; Schema: upro; Owner: -
--

CREATE TABLE upro.person_organ_profiles_part1 (
    row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
    pr_rand_id text,
    or_rand_id text,
    or_path text[],
    status smallint DEFAULT 1,
    start_date date,
    end_date date,
    part_key character varying(24),
    cr timestamp with time zone DEFAULT now() NOT NULL,
    rev_seq smallint DEFAULT 1 NOT NULL,
    up timestamp with time zone DEFAULT now() NOT NULL,
    branch text NOT NULL,
    meta jsonb
);


--
-- Name: view_person_organ_profiles_ir_organs; Type: VIEW; Schema: upro; Owner: -
--

CREATE VIEW upro.view_person_organ_profiles_ir_organs AS
 SELECT t1.row_id,
    t1.pr_rand_id,
    t1.or_rand_id,
    t1.or_path,
    t1.start_date,
    t1.end_date,
    t1.part_key,
    t1.cr,
    t1.rev_seq,
    t1.up,
    t1.branch,
    t1.meta,
    t1.status,
    t2.name AS or_name,
    t2.local_id,
    (t2.sida2 ->> 'stagetype_id'::text) AS stagetype_id,
    (COALESCE((t2.meta ->> 'typology'::text), NULL::text))::jsonb AS typology
   FROM (upro.person_organ_profiles t1
     LEFT JOIN entity.ir_organs t2 ON ((t1.or_rand_id = t2.rand_id)));


--
-- Name: ir_organs_financial row_id; Type: DEFAULT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organs_financial ALTER COLUMN row_id SET DEFAULT nextval('entity.ir_organs_financial_row_id_seq'::regclass);


--
-- Name: ir_roles row_id; Type: DEFAULT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_roles ALTER COLUMN row_id SET DEFAULT nextval('entity.ir_roles_row_id_seq1'::regclass);


--
-- Name: backup_logs row_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_logs ALTER COLUMN row_id SET DEFAULT nextval('public.backup_logs_row_id_seq'::regclass);


--
-- Name: coding_sheet coding_sheet_entity_prop_value; Type: CONSTRAINT; Schema: dic; Owner: -
--

ALTER TABLE ONLY dic.coding_sheet
    ADD CONSTRAINT coding_sheet_entity_prop_value UNIQUE (entity, prop_name, prop_value_code);


--
-- Name: coding_sheet coding_sheet_pkey; Type: CONSTRAINT; Schema: dic; Owner: -
--

ALTER TABLE ONLY dic.coding_sheet
    ADD CONSTRAINT coding_sheet_pkey PRIMARY KEY (row_id);


--
-- Name: general_packs general_packs_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.general_packs
    ADD CONSTRAINT general_packs_pkey PRIMARY KEY (row_id);


--
-- Name: general_packs general_packs_rand_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.general_packs
    ADD CONSTRAINT general_packs_rand_id UNIQUE (rand_id);


--
-- Name: ir_organ_class ir_organ_class_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organ_class
    ADD CONSTRAINT ir_organ_class_pkey PRIMARY KEY (row_id);


--
-- Name: ir_organ_class ir_organ_class_rand_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organ_class
    ADD CONSTRAINT ir_organ_class_rand_id UNIQUE (rand_id);


--
-- Name: ir_organs_financial ir_organs_financial_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organs_financial
    ADD CONSTRAINT ir_organs_financial_pkey PRIMARY KEY (row_id);


--
-- Name: ir_organs ir_organs_local_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organs
    ADD CONSTRAINT ir_organs_local_id UNIQUE (local_id);


--
-- Name: ir_organs ir_organs_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organs
    ADD CONSTRAINT ir_organs_pkey PRIMARY KEY (row_id);


--
-- Name: ir_organs ir_organs_rand_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_organs
    ADD CONSTRAINT ir_organs_rand_id UNIQUE (rand_id);


--
-- Name: ir_roles ir_roles_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.ir_roles
    ADD CONSTRAINT ir_roles_pkey PRIMARY KEY (row_id);


--
-- Name: packs pack_rand_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.packs
    ADD CONSTRAINT pack_rand_id UNIQUE (rand_id);


--
-- Name: packs_config packs_config_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.packs_config
    ADD CONSTRAINT packs_config_pkey PRIMARY KEY (row_id);


--
-- Name: packs_config packs_config_rand_id; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.packs_config
    ADD CONSTRAINT packs_config_rand_id UNIQUE (rand_id);


--
-- Name: packs packs_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.packs
    ADD CONSTRAINT packs_pkey PRIMARY KEY (row_id);


--
-- Name: persons_addresses persons_addresses_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_addresses
    ADD CONSTRAINT persons_addresses_pkey PRIMARY KEY (row_id);


--
-- Name: persons_contacts persons_contacts_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_contacts
    ADD CONSTRAINT persons_contacts_pkey PRIMARY KEY (row_id);


--
-- Name: persons_family persons_family_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_family
    ADD CONSTRAINT persons_family_pkey PRIMARY KEY (row_id);


--
-- Name: persons_family persons_family_rand_id_family_rand_id_unique; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_family
    ADD CONSTRAINT persons_family_rand_id_family_rand_id_unique UNIQUE (rand_id, family_rand_id);


--
-- Name: persons_homo persons_homo_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_homo
    ADD CONSTRAINT persons_homo_pkey PRIMARY KEY (row_id);


--
-- Name: persons persons_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons
    ADD CONSTRAINT persons_pkey PRIMARY KEY (row_id);


--
-- Name: persons_profession persons_profession_pkey; Type: CONSTRAINT; Schema: entity; Owner: -
--

ALTER TABLE ONLY entity.persons_profession
    ADD CONSTRAINT persons_profession_pkey PRIMARY KEY (row_id);


--
-- Name: person_organ_profiles person_organ_profiles_pkey; Type: CONSTRAINT; Schema: upro; Owner: -
--

ALTER TABLE ONLY upro.person_organ_profiles
    ADD CONSTRAINT person_organ_profiles_pkey PRIMARY KEY (row_id);


--
-- Name: persons_addresses_phone_number_idx; Type: INDEX; Schema: entity; Owner: -
--

CREATE INDEX persons_addresses_phone_number_idx ON entity.persons_addresses USING btree (phone_number) WITH (fillfactor='100', deduplicate_items='true');


--
-- Name: persons_addresses_postcode_idx; Type: INDEX; Schema: entity; Owner: -
--

CREATE INDEX persons_addresses_postcode_idx ON entity.persons_addresses USING btree (postcode) WITH (fillfactor='100', deduplicate_items='true');


--
-- Name: persons_addresses_rand_id_idx; Type: INDEX; Schema: entity; Owner: -
--

CREATE INDEX persons_addresses_rand_id_idx ON entity.persons_addresses USING btree (pr_rand_id) WITH (fillfactor='100', deduplicate_items='true');


--
-- Name: persons_addresses_type_idx; Type: INDEX; Schema: entity; Owner: -
--

CREATE INDEX persons_addresses_type_idx ON entity.persons_addresses USING btree (type) WITH (fillfactor='100', deduplicate_items='true');


--
-- Name: persons_addresses auto_up_time; Type: TRIGGER; Schema: entity; Owner: -
--

CREATE TRIGGER auto_up_time BEFORE UPDATE ON entity.persons_addresses FOR EACH ROW EXECUTE FUNCTION public.update_up_time();


--
-- PostgreSQL database dump complete
--

\unrestrict 4dwtMbERzVPc9y4poXORYZJmzLgbbdjeAUDb7dCjB9MXiUxkrnikoDmy33eEAGQ

