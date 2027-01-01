# Crash data beyond Washington: can CrashMap expand?

Research date: 2026-12-29 (Pacific). Only bicycle and pedestrian crashes were considered. No code was changed and no data was imported.

## Summary

CrashMap can expand. Several jurisdictions publish one record per crash with coordinates, but few give an explicit right to republish statewide data.

**Recommendation (judgment, not a source claim):**

1. **Add Oregon first.** It borders Washington, the Oregon Department of Transportation (ODOT) publishes crash points for 2021–2025 through a public ArcGIS REST service, and its severity scale maps to ours. Get ODOT's written confirmation that republishing is allowed, because we found no license and no prohibition. Metro's RLIS crash layer, which does grant publication with attribution, is a fallback for the Portland tri-county area only.
2. **Add North Carolina second.** The North Carolina Department of Transportation (NCDOT) non-motorist layer covers 2007–2025 statewide, with severity and age. Confirm reuse with NCDOT: the layer states no license, and the ncdot.gov website terms restrict reuse (we could not tell whether they cover data).

**If you want explicit permission today** instead, start with [Austin](#texas) (public domain), [Chicago](#illinois) (allowed with a required disclaimer) or [FARS](#national-sources) (fatal crashes only).

## How to read this report

Claims in the jurisdiction sections carry one of three tags:

- **Verified by query:** we ran a read-only query or download and saw the result, or opened the cited page.
- **Stated by publisher:** the publisher says so; we did not test it.
- **Unconfirmed:** we could not check it, or it rests on a search snippet or our inference.

Ratings:

- **Ready:** per-crash coordinates, pedestrians and bicyclists identifiable, a usable feed, and no term we found that forbids republishing.
- **Workable:** usable with effort (permission, missing fields or geocoding, or partial coverage).
- **Not usable:** terms forbid republishing on a public map, or the data cannot be mapped.

"Ready" does not mean licensed. The **Republishing** column says what the publisher grants: **granted**, **not stated**, **restricted** (conditions or ambiguity) or **forbidden**. Nothing here is legal advice.

## Comparison table

Population figures are U.S. Census Bureau [Vintage 2026 estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2026/state/totals/NST-EST2026-ALLDATA.csv). Washington is 13th (8.02M).

| Jurisdiction          | Best source                         | Rating                                             | Republishing                                        | Main limit                                  | Ped / bike volume                                            |
| --------------------- | ----------------------------------- | -------------------------------------------------- | --------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Oregon                | ODOT REST                           | Ready                                              | Not stated                                          | No license                                  | 824 / 570 (2025)                                             |
| Idaho                 | LHTAC WFS                           | Workable                                           | Not stated                                          | Duplicate rows, incomplete counts           | 410 rows, duplicated (one query)                             |
| British Columbia      | ICBC Tableau                        | Workable                                           | Granted                                             | Yearly block counts, no date or severity    | 11,782 / 10,993 (2021–2025)                                  |
| California            | CCRS; San Francisco, San Jose       | Workable (cities ready)                            | Granted                                             | Only about half of rows have coordinates    | 25,219 crashes, 13,868 with latitude (2025)                  |
| Texas                 | Austin open data                    | Workable only with TxDOT permission (Austin ready) | Forbidden on TxDOT layers; granted for Austin       | TxDOT layer terms prohibit distribution     | 10,017 (Austin, 2010–2026)                                   |
| Florida               | FDOT ArcGIS                         | Workable                                           | Restricted                                          | All-severity data ends mid-2022             | 57,129 / 56,377 (older layer)                                |
| New York              | NYC Motor Vehicle Collisions        | Not usable statewide; NYC ready                    | Granted (NYC)                                       | State data has no coordinates               | 138,914 / 68,764 (NYC crashes)                               |
| Pennsylvania          | PennDOT                             | Workable                                           | Not stated                                          | No day of month, 2019–2023                  | 16,588 / 4,500 (2019–2023)                                   |
| Illinois              | IDOT; Chicago                       | Workable (Chicago ready)                           | Not stated; granted for Chicago                     | No statewide grant                          | 7,966 (2025, statewide); 27,398 / 19,656 (Chicago)           |
| Ohio                  | ODOT                                | Workable                                           | Not stated                                          | No full crash date                          | 2,662 / 1,352 (2025)                                         |
| Georgia               | None statewide                      | Not usable                                         | Not stated                                          | No usable statewide feed                    | None counted                                                 |
| North Carolina        | NCDOT non-motorist layer            | Ready                                              | Not stated                                          | Hour only; terms unclear                    | 39,753 / 17,708 (2007–2025)                                  |
| Michigan              | SEMCOG; MDOT                        | Workable (SEMCOG 7 counties ready)                 | Restricted statewide; granted for SEMCOG            | SEMCOG requires a notice and indemnity      | 11,648 / 8,270 (SEMCOG, 2016–2025)                           |
| Ontario               | Toronto and other municipal portals | Workable                                           | Granted by several cities; forbidden by York police | City-by-city patchwork                      | 3,450 / 940 (Toronto killed or seriously injured, 2006–2026) |
| Quebec                | SAAQ; Montreal                      | Not usable                                         | Granted (CC BY 4.0)                                 | SAAQ has no coordinates; Montreal ends 2021 | 10,722 / 6,549 (Montreal, 2012–2021)                         |
| National (US)         | FARS                                | Ready, fatal only                                  | Granted                                             | Fatal crashes only                          | 7,406 / 1,184 crashes (2023)                                 |
| National (US, Canada) | CRSS, NCDB                          | Not usable                                         | Not relevant                                        | Sample or no locations                      | None                                                         |

## What would have to change

This section is our synthesis of the code, the pipeline and the findings below.

### Schema

- **Add a `Source` column** (for example `WSDOT`, `ODOT`). It is needed for per-source attribution, refresh and removal.
- **Keep one primary key, prefix new IDs.** `ColliRptNum` is the only primary key, the GraphQL ID and the Apollo cache key. Prefix non-Washington IDs (such as `OR-…`) and leave WSDOT IDs unchanged, so no existing row or link changes.
- **Source key quirks:** North Carolina has 5 duplicate `CrashID`s; Florida's vulnerable road user layer and Idaho's WFS return duplicate rows; FARS `ST_CASE` is unique only within a year; California's report number is not unique.
- **Never load two sources for the same area.** This includes FARS on top of state data. Michigan's sources overlap, and Chicago records need matching on `idot_control_no` before any statewide Illinois load.

### Severity mapping

Our buckets are in `lib/graphql/resolvers.ts` (`SEVERITY_BUCKETS`). Raw values that are not listed pass through unbucketed, so each new source needs an explicit mapping.

| Source value                 | Our `MostSevereInjuryType`                 | Note                                                                                  |
| ---------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| K, fatal                     | `Dead at Scene` or a new raw value `Fatal` | Adding `Fatal` to the Death bucket is a small code change and avoids inventing detail |
| A, serious or incapacitating | `Suspected Serious Injury`                 |                                                                                       |
| B, minor or evident          | `Suspected Minor Injury`                   |                                                                                       |
| C, possible                  | `Possible Injury`                          |                                                                                       |
| O, property damage only      | `No Apparent Injury`                       | Hidden by default                                                                     |
| Unknown                      | `Unknown`                                  | Hidden by default                                                                     |
| Injured, severity not given  | Needs a decision                           | Affects New York City, ICBC, York police and Pennsylvania (code 8 is 26% of rows)     |

Mapping "injured, severity not given" to `Unknown` would hide those crashes by default. Toronto's killed-or-seriously-injured data and New York City's killed/injured flags are coarser than KABCO, so the severity filter would mean something different in those areas.

### Pedestrian and bicyclist overlap

`Mode` holds one value per crash. Keep the WSDOT rule: `Pedestrian` if any pedestrian was involved, otherwise `Bicyclist`. Observed overlaps were small: Oregon 0–1 a year, SEMCOG 4, New York City 535, Pennsylvania 7, Atlanta 23, Florida 151. North Carolina gives one value per row.

### Fields that differ

- **Full date is required.** Ohio, Pennsylvania (2019–2023) and ICBC lack a day of month.
- **Time** is sometimes hour only.
- **`AgeGroup`** is often absent, and **`InvolvedPersons`** is defined differently.

### Application

- There is no state selector: `components/filters/GeographicFilter.tsx` hardcodes Washington, and the default state is set in `context/FilterContext.tsx` and `lib/filterUrlState.ts`. Filter badges omit the state, and the info panel text says Washington.
- Date presets end at the newest crash in the whole table. Sources with different lags would skew them, so compute the newest date per state.
- County names repeat across states, so county filtering must always include the state.
- The 40,000 display cap would be reached sooner.
- Each source needs visible attribution, and some need a specific disclaimer.

### Pipeline

The companion `esri-exporter` is specific to WSDOT, so each source needs its own adapter. Many sources publish a full year once a year, which suits replace-by-source-and-year rather than our monthly upsert. Refresh the `filter_metadata` and `available_years` materialized views after each load, as now.

## Jurisdictions

The order follows the request: Washington's neighbors, the ten most populous states, Ontario and Quebec, then national sources.

### Oregon

**Rating: ready.** Republishing: not stated.

- **Publisher:** [ODOT Crash Analysis and Reporting Unit](https://www.oregon.gov/odot/data/pages/crash.aspx).
- **Access:** anonymous [ArcGIS REST](https://gis.odot.state.or.us/arcgis1006/rest/services/transgis/catalog/MapServer), layers 183–187 for 2021–2025 (verified by query). Older years need the geodatabase download (stated by publisher).
- **Records:** one point per crash with `CRASH_ID`, `LAT_DD`, `LONGTD_DD`; 4 ped/bike rows in 2024 were unlocated (verified by query).
- **Ped/bike:** `TOT_PED_CNT > 0`, `TOT_PEDCYCL_CNT > 0` (verified by query).
- **Severity:** `HIGHEST_INJ_SVRTY_CD`, KABC; K is a single death value. 2024 ped and bike: K 103, A 259, B 652, C 330, no property-damage rows (verified by query).
- **Our other fields:** date, hour (no minutes), county, city, region, road class (usable as `Jurisdiction`), persons involved. No age group in this layer (verified by query).
- **Years and lag:** calendar 2021–2025, released annually; 2025 is available (verified by query).
- **Threshold and gaps** ([disclaimers PDF](https://www.oregon.gov/odot/Data/documents/Crash_Data_Disclaimers.pdf), stated by publisher): drivers self-report; injury, death or damage over $2,500; motor vehicle crashes on public roads only, so no bike-only or bike–pedestrian crashes. Bicycle crashes with no emergency response are under-reported.
- **Terms:** no open license and no prohibition found. The disclaimers PDF mentions data "re-released by our customers", which contemplates re-release but grants nothing.
- **Cost or account:** none (verified by query).

| Year | Pedestrian crashes | Bicycle crashes |
| ---- | ------------------ | --------------- |
| 2021 | 739                | 454             |
| 2022 | 801                | 495             |
| 2023 | 747                | 541             |
| 2024 | 816                | 529             |
| 2025 | 824                | 570             |

**Local sources**

- [Metro RLIS crashes](https://services2.arcgis.com/McQ0OlIABe29rJJy/arcgis/rest/services/Crashes/FeatureServer/0) (Portland tri-county): 7,535 pedestrian and 6,707 bicycle crashes, 2007–2023 (verified by query; the description says 2024, which returns no rows). Its [license](https://rlisdiscovery.oregonmetro.gov/pages/open-database-license) grants publishing with attribution, forbids sublicensing, and treats use as acceptance.
- [SKATS](https://services2.arcgis.com/89BLPQl3PdPQE7iy/arcgis/rest/services/SKATSCrashes_2024_forOnlineMaps/FeatureServer/0) (Salem–Keizer): 72 pedestrian and 45 bicycle rows with age groups, derived from ODOT (verified by query; year inferred from the layer name).
- Portland Bureau of Transportation: no raw bicycle and pedestrian download found (unconfirmed). The data.oregon.gov catalog returned 0 crash results (verified by query).

### Idaho

**Rating: workable.** Republishing: not stated.

- **Publisher:** [Idaho Transportation Department (ITD)](https://itd.idaho.gov/safety/) is official. The queryable copy is a public GeoServer run by the [Local Highway Technical Assistance Council (LHTAC)](https://gis.lhtac.org/).
- **Access:** LHTAC [WFS](https://gis.lhtac.org/geoserver/ows?service=WFS&request=GetCapabilities) with GeoJSON (verified by query). ITD's [REST service](https://gis.itd.idaho.gov/arcgisprod/rest/services/ArcGISOnline/CrashLayers/MapServer) returned a server error on every request (verified by query).
- **Records:** `serial_number`, `latitude`, `longitude`. In layer `crash_all_mv`, every 2021–2024 ped/bike crash appears twice; deduplicate on `serial_number` (verified by query).
- **Ped/bike:** text field `events` containing "Pedestrian" or "Pedalcycle"; no person type (verified by query).
- **Severity:** "Fatal Accident" and A, B, C injury and property-damage classes; map as KABCO (verified by query).
- **Our other fields** (`crash_5yr_mv`): date, time, county, city (sometimes null), region, jurisdiction, units, one `age` of unclear meaning. No persons-involved count.
- **Years and lag:** 2021–2025 in `crash_5yr_mv`, 2016–2025 in `crash_all_mv` (verified by query). LHTAC's refresh schedule is unconfirmed.
- **Threshold and gaps** ([ITD 2025 report](https://apps.itd.idaho.gov/Apps/OHS/Crash/25/Analysis.pdf)): police-investigated only; injury, death or damage over $1,500; public roads; a motor vehicle must be involved. The LHTAC counts are about 82–88% of ITD's for bicycles and also lower for pedestrians, cause unknown.
- **Terms:** none found that permit or forbid republishing. The WFS `AccessConstraints` value "NONE" is a server setting, not a license (verified by query).
- **Cost or account:** none for the WFS.

| Year | Pedestrian (LHTAC / ITD) | Bicycle (LHTAC / ITD) |
| ---- | ------------------------ | --------------------- |
| 2021 | 191 / 218                | 142 / 173             |
| 2022 | 199 / 229                | 166 / 194             |
| 2023 | 192 / 226                | 171 / 195             |
| 2024 | 208 / 245                | 205 / 247             |
| 2025 | 215 / 264                | 272 / 311             |

**Local sources:** [COMPASS](https://swidrdc.org/arcgis/rest/services/COMPASSData/CrashData/FeatureServer) (Ada and Canyon counties) has a person table with age running into 2025 (113 pedestrian and 136 bicycle crashes in 2024); joining it to coordinates for 2023–2025 was not tested, and it states no license. An [Ada County ped/bike layer](https://services6.arcgis.com/xuMXrcXU302xOQfc/arcgis/rest/services/ITD_Crash0523_PedestrianBicycle/FeatureServer/0) covers 2005–2023, also without a license. No Ada County Highway District or Boise crash layer was found.

### British Columbia

**Rating: workable.** Republishing: granted, with attribution.

- **Publisher:** ICBC, the provincial auto insurer, through [dashboards on Tableau Public](https://public.tableau.com/app/profile/icbc) listed in the [BC Data Catalogue](https://catalogue.data.gov.bc.ca/dataset/icbc-reported-crashes).
- **Access:** CSV export of dashboard views and a [downloadable workbook](https://public.tableau.com/workbooks/ICBCReportedCrashes.twb) (about 25 MB, not downloaded). No record-level API. Row-level data is restricted to research applications (verified by query).
- **Records:** **not one per crash.** The view CSV gives location, municipality and counts, with no coordinates, date, severity or ID (verified by query). The workbook reportedly holds block-level latitude and longitude with counts (unconfirmed: [third-party code](https://github.com/Licker-Geospatial-Consulting/ICBC-Playground)). ICBC calls coordinates approximate, and some are blank (stated by publisher).
- **Ped/bike:** separate pedestrian and cyclist dashboards (verified by query). A crash involving both would appear in each (unconfirmed, inference).
- **Severity:** none in the public views (unconfirmed for the workbook). Everything would be `Unknown`, which we hide by default.
- **Our other fields:** municipality and region. No county, full date, age group, persons count or report number.
- **Years and lag:** rolling 2021–2025 (verified by query), refreshed yearly by late spring or summer ([ICBC background](https://www.icbc.com/assets/en/3MhMVKX1BftrU7KVDFLMDG/background-data.pdf), stated by publisher).
- **Threshold and gaps:** only crashes reported to ICBC (stated by publisher). The separate police data is aggregate only and its reporting threshold rose sharply in 2019.
- **Terms:** [ICBC Open Data Licence](https://www.icbc.com/policies/open-data-licence) (opened and read): you may "copy, modify, publish, translate, adapt, distribute or otherwise use" the information. It requires an attribution statement and treats use as acceptance.
- **Cost or account:** none for public data.

| Year | Pedestrian crashes | Cyclist crashes |
| ---- | ------------------ | --------------- |
| 2021 | 2,056              | 1,880           |
| 2022 | 2,153              | 1,946           |
| 2023 | 2,404              | 2,243           |
| 2024 | 2,529              | 2,414           |
| 2025 | 2,640              | 2,510           |

Counts verified by query.

**Other sources:** Vancouver Police GeoDASH is reportedly non-commercial only (unconfirmed, search snippet). We found no collision dataset on the Vancouver, Surrey, Victoria or Saanich portals; Kelowna publishes annual totals only; [BikeMaps.org](https://bikemaps.org/) is crowdsourced with no reuse license found.

### California

**Rating: workable statewide; San Francisco and San Jose ready.** Republishing: granted.

- **Publisher:** California Highway Patrol, [California Crash Reporting System (CCRS)](https://data.ca.gov/dataset/ccrs).
- **Access:** CKAN API with SQL, and yearly CSVs for crashes, parties and injured persons (62–212 MB each) (verified by query).
- **Records:** one row per crash, but coordinates are often missing or invalid (positive longitudes, placeholder values). Of 25,219 pedestrian and bicycle crashes in 2025, 13,868 (55%) had a latitude, range not checked. Highway Patrol reports nearly all have one; many city police reports do not: Los Angeles 98 of 2,332, San Francisco 33 of 1,120 (verified by query).
- **Ped/bike:** party type `Pedestrian` or `Bicyclist`; the crash-level "involved with" code misses some (verified by query).
- **Severity:** `ExtentOfInjuryCode` on the injured-person table: `Fatal`, `SuspectSerious`, `SuspectMinor`, `PossibleInjury` and older inactive equivalents map to our four injury values. No injured row means `No Apparent Injury` or `Unknown`.
- **Our other fields:** date and time, city, county code (needs a lookup), age, person rows, road-type flags. No region. The report number is not unique, so key on `Collision Id`.
- **Years and lag:** 2016 to present, updated daily; the 2026 file ran to 2026-12-28 (verified by query).
- **Threshold and gaps:** includes non-injury crashes. Which agencies report, and coverage of bicycle crashes without a motor vehicle, are unconfirmed.
- **Terms:** dataset marked public domain; the [conditions of use](https://data.ca.gov/conditions-of-use) say information "may be distributed or copied as permitted by law" (verified).
- **Cost or account:** none.

| Year | Pedestrian (crash-level code) | Bicycle (crash-level code) | Either, with latitude |
| ---- | ----------------------------- | -------------------------- | --------------------- |
| 2021 | 11,687                        | 7,532                      | 9,239                 |
| 2022 | 12,466                        | 8,466                      | 10,705                |
| 2023 | 13,059                        | 8,831                      | 12,112                |
| 2024 | 13,507                        | 9,977                      | 13,150                |
| 2025 | 12,943                        | 10,319                     | 12,757                |

These use the narrower crash-level code (verified by query); the party table gives the higher 2025 total above.

**Other sources**

- [UC Berkeley TIMS](https://tims.berkeley.edu/about.php) geocodes injury crashes and may close the coordinate gap. It asks publishers to acknowledge the source but states no redistribution grant, and some features need a free account (not created). Its coverage of CCRS records is unconfirmed.
- [San Francisco](https://data.sf.gov/resource/ubvf-ztfx.json): injury crashes, 2005 to November 2026; 15,526 pedestrian and 9,148 bicycle, nearly all with latitude; PDDL license. **Ready.**
- [San Jose](https://data.sanjoseca.gov/): 17,024 pedestrian and 19,171 bicycle rows, 1977 to December 2026, with coordinates, severity and age range; CC BY. **Ready.**
- [Los Angeles](https://data.lacity.org/resource/d5tf-ez2w.json): frozen since March 2025, no severity. **Not usable.**
- [San Diego](https://seshat.datasd.org/traffic_collisions/pd_collisions_datasd.csv): no coordinates or mode. **Not usable.**

### Texas

**Rating: workable only if TxDOT permits republishing; Austin ready.** Republishing: forbidden on TxDOT's GIS layers, granted for Austin.

- **Publisher:** Texas Department of Transportation (TxDOT), [Crash Records Information System (CRIS)](https://www.txdot.gov/data-maps/crash-reports-records/crash-data-analysis-statistics.html).
- **Access:** a browser query tool, and public extract files after free self-registration ([guide](https://www.txdot.gov/content/dam/docs/division/trf/crash-records/cris-guide.pdf), stated by publisher). Not registered.
- **Records, ped/bike and fields:** unconfirmed for the statewide extract; city copies of CRIS carry coordinates.
- **Severity** (as Austin publishes CRIS codes): 4 killed, 1 incapacitating, 2 non-incapacitating, 3 possible, 5 not injured, 0 unknown (verified by query).
- **Years and lag:** ten years plus the current year (stated by publisher).
- **Threshold:** peace officer crash reports; the reporting threshold was not checked.
- **Terms:** the extract pages state no redistribution rule, and click-through terms were not seen. TxDOT's [ArcGIS layer terms](https://www.arcgis.com/home/item.html?id=93b84dccf1ec4440b1475c4290ac21ff) say distribution to third parties without written consent "is strictly prohibited", so those layers are **not usable**.
- **Cost or account:** free account; no fee stated.

**Local sources**

- [Austin](https://data.austintexas.gov/d/y2wy-tgr5): **ready.** One row per crash with coordinates, 2010 to 2026-12-14, two-week lag. 10,017 pedestrian and bicycle crashes, 9,958 with latitude (verified by query). The [portal terms](https://data.austintexas.gov/stories/s/ranj-cccq) place datasets in the public domain. The victim table holds only fatal and serious injuries, so other crashes have no age.
- [Houston region (H-GAC)](https://services1.arcgis.com/Z6SBWLWGRRejblAA/arcgis/rest/services/Crash_Data_2021_2025/FeatureServer): 8,258 pedestrian and 4,109 cyclist rows, 2021–2025, 13 counties, with severity (verified by query). No license text, so ask first. **Workable.**
- Dallas, San Antonio, Fort Worth and El Paso: no current crash point dataset found (unconfirmed).

### Florida

**Rating: workable.** Republishing: restricted (unclear).

- **Publisher:** Florida Department of Transportation (FDOT) [State Safety Office](https://www.fdot.gov/safety/safetyengineering/crash-data.shtm); the highway safety department (FLHSMV) is custodian of crash reports (stated by publisher).
- **Access:** ArcGIS REST. An all-severity [crash service](https://gis.fdot.gov/arcgis/rest/services/Crashes_All/FeatureServer) with separate pedestrian and bicyclist layers, and a current [vulnerable road user layer](https://services1.arcgis.com/O1JpcwDW8sjYuddV/arcgis/rest/services/Vulnerable_Road_User_Segments/FeatureServer/0) with fatal and serious injuries only (verified by query).
- **Records:** points per crash, no null coordinates in the ped and bike layers. The vulnerable road user layer duplicates rows (10,405 rows, 9,498 distinct reports) (verified by query).
- **Ped/bike:** pedestrian and bicyclist indicator fields; 151 crashes are both (verified by query).
- **Severity:** `INJSEVER` 0–6, no codebook read. 5 fatal, 4 serious and 1 no injury were checked against injury counts; 3 minor, 2 possible, 0 unknown and 6 are unconfirmed inferences. The current layer has only `Fatality` and `Serious Injury`.
- **Our other fields:** date, time, county, district, city code (the current layer has city names), persons count. No ages.
- **Years and lag:** the all-severity service spans 2011 to 2022-07-01 and thins out from 2019, despite its description of weekly updates; the current layer covers 2020–2024 (verified by query).
- **Threshold and gaps:** short-form crashes are omitted (stated by publisher). Bike crashes without a motor vehicle are unconfirmed.
- **Terms:** no open license. The same data's [service description](https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/MapServer?f=json) limits use to "purposes deemed appropriate by the Florida Department of Transportation" (verified).
- **Cost or account:** none for the services. Record-level access to Signal Four Analytics is restricted (unconfirmed).

| Counts (verified by query)            | Pedestrian | Bicyclist |
| ------------------------------------- | ---------- | --------- |
| All severities, 2011 to mid-2022      | 57,129     | 56,377    |
| 2018 (last full year before the drop) | 6,883      | 6,482     |

The current fatal and serious layer has 9,498 distinct crashes for 2020–2024.

**Local source:** a [Palm Beach planning organization layer](https://services5.arcgis.com/79IoFXBn9ZeqmVlC/arcgis/rest/services/pal_crash_event/FeatureServer/0) reportedly covers 2019–2024; counts and terms were not checked.

### New York

**Rating: not usable statewide; New York City ready.**

**State (Department of Motor Vehicles)**

- **Publisher and access:** [data.ny.gov crash cases](https://data.ny.gov/d/e8ky-4vqe), Socrata API.
- **Records:** **no coordinates and no crash ID** (verified by query), so it cannot be mapped. The person table cannot be joined to cases.
- **Ped/bike and severity:** event descriptions name pedestrians and bicyclists; person injury severity is Killed, Severe, Moderate, Minor, unknown or Uninjured.
- **Years:** 2021–2024, annual (verified by query).
- **Volume:** 47,700 pedestrian and 30,955 bicyclist collision events (verified by query).
- **Terms:** [OPEN-NY terms](https://data.ny.gov/download/77gx-ii52/application/pdf) allow use "as you wish" absent malice; use counts as agreement. The terms are not the obstacle.
- State Department of Transportation record-level data appears limited to government users or records requests (unconfirmed, search snippets).

**New York City (NYPD)**

- **Publisher and access:** NYC Open Data [crashes](https://data.cityofnewyork.us/d/h9gi-nx95) and [persons](https://data.cityofnewyork.us/d/f55k-p6yu), Socrata API, free.
- **Records:** one row per crash; about 6% of ped and cyclist crashes lack coordinates (verified by query).
- **Ped/bike:** injured and killed counts, plus person type on the persons table.
- **Severity:** only killed or injured. "Injured" matches none of our values.
- **Our other fields:** date, time, borough, street names, age on persons. No county (derive from borough) or road jurisdiction.
- **Years and lag:** 2012-07-01 to 2026-12-26, updated daily (verified by query).
- **Threshold and gaps:** police report where someone is injured or killed or damage is at least $1,000 (stated by publisher); preliminary data.
- **Terms:** the [Open Data FAQ](https://www.nyc.gov/opendata/get-started/FAQs) says "There are no restrictions on the use of Open Data." The city may require source, version and modifications to be identified.
- **Volume:** 138,914 pedestrian crashes (130,365 with latitude) and 68,764 cyclist crashes (64,463), injured or killed only; 535 are both (verified by query).

### Pennsylvania

**Rating: workable.** Republishing: not stated.

- **Publisher:** PennDOT: [crash download app](https://experience.arcgis.com/experience/51809b06e7b140208a4ed6fbad964990), [open data portal](https://data-PennShare.opendata.arcgis.com) and [query tool](https://crashinfo.penndot.pa.gov).
- **Access:** yearly statewide zips (about 24 MB, not downloaded) and an ArcGIS [2019–2023 layer](https://services1.arcgis.com/jOy9iZUXBy03ojXb/arcgis/rest/services/CRASH2019_2023/FeatureServer/8).
- **Records:** one row per crash (`CRN`) with coordinates; no ped or bike row lacks latitude (verified by query).
- **Ped/bike:** `PED_COUNT`, `BICYCLE_COUNT` (verified by query).
- **Severity** ([data dictionary](https://gis.penndot.pa.gov/gishub/crashZip/Crash_Data_Dictionary_2026.pdf)): 1 fatal, 2 serious, 3 minor, 4 possible, 8 injury of unknown severity, 9 unknown if injured, 0 property damage, 5 died before the crash. Code 8 is 5,421 of 21,081 ped/bike crashes (26%).
- **Our other fields:** year, month, weekday, time, county and municipality codes, district, persons count. **No day of month** in the 2019–2023 layer or the dictionary. The older 2017–2021 layer has a full date; the 2025 zip is unconfirmed.
- **Years and lag:** downloads keep 20 years; the 2025 file appeared by June 2026.
- **Threshold and gaps:** public roads, at least one motor vehicle, injury, death or a tow-away. Bike-only and bike–pedestrian crashes are excluded (stated by publisher).
- **Terms:** no PennDOT data license found, and the state site reserves all rights. That is not permission.
- **Cost or account:** none.
- **Volume, 2019–2023:** 16,588 pedestrian and 4,500 bicycle crashes (verified by query).

**Local sources**

- [Allegheny County](https://data.wprdc.org/dataset/allegheny-county-crash-data): 2004–2025, labelled CC0 by the county portal; 283 pedestrian and 89 bicycle crashes in 2025; no day of month (verified by query).
- [Philadelphia](https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/collision_crash_2021_2025/FeatureServer/0): 4,830 pedestrian and 1,210 bicycle crashes, 2021–2025 (verified by query). Its [data license](https://opendataphilly.org/datasets/crashes/) and the city's [site terms](https://www.phila.gov/terms-of-use/), which bar republication without written permission, conflict or overlap; unresolved, so ask the city.

### Illinois

**Rating: workable statewide; Chicago ready.** Republishing: not stated statewide, granted for Chicago.

**Statewide (Illinois Department of Transportation, IDOT)**

- **Publisher and access:** [IDOT ArcGIS services](https://services2.arcgis.com/aIrBD8yn1TDTEXoz/ArcGIS/rest/services), one per year for 2012–2025 with differing schemas (verified by query).
- **Records:** one point per crash. Rows with null latitude still carry a bogus geometry, so filter on the latitude fields (verified by query).
- **Ped/bike:** first crash type `Pedestrian` or `Pedalcyclist`; the person table catches others.
- **Severity:** fatal, A, B, C and no injury (KABCO).
- **Our other fields:** crash ID, city, county, date, time, age on persons. No region.
- **Years and lag:** 2012–2025; no 2026 layer, so lag looks like 10 months or more (unconfirmed).
- **Threshold and gaps:** injury, death or damage of $1,500 ($500 if a driver is uninsured) (unconfirmed, search snippet).
- **Terms:** no republishing grant or ban found; the item license is empty or an accuracy disclaimer. Silence is not permission.
- **Cost or account:** none for queries.
- **Volume, 2025:** 7,966 crashes: 4,485 pedestrian and 3,481 cyclist first-type; 4,616 are in Chicago (verified by query).

**Chicago**

- **Publisher and access:** Chicago Police through the city's Socrata [crashes](https://data.cityofchicago.org/resource/85ca-t3if.json) and [people](https://data.cityofchicago.org/resource/u6pd-qa9d.json) datasets.
- **Records and fields:** one row per crash with coordinates for nearly all; ped/bike by first crash type or person type; KABCO-like injury values; date and age. Includes `idot_control_no` for matching IDOT records (not tested).
- **Volume:** 27,398 pedestrian (from June 2013) and 19,656 cyclist crashes (from August 2015) to 2026-12-28, updated daily (verified by query). Citywide coverage starts September 2017 (stated by publisher).
- **Gaps:** city streets only, no interstates; about half of reports are self-reported (stated by publisher).
- **Terms:** the city's [data terms](https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html) (opened and read) allow secondary applications if they carry a required disclaimer beginning "This site provides applications using data that has been modified for use". Copy the full text from that page. The city may require you to stop, and there is an indemnity clause.
- **Cost or account:** none.

### Ohio

**Rating: workable.** Republishing: not stated.

- **Publisher and access:** Ohio Department of Transportation (ODOT) [TIMS ArcGIS services](https://tims.dot.state.oh.us/ags/rest/services), one per year.
- **Records:** one row per crash; every 2021–2025 ped/bike row has latitude (verified by query).
- **Ped/bike:** crash type `Pedestrian` or `Pedalcycles` only; secondary involvement is missed.
- **Severity:** fatal, serious, minor, possible, none (KABCO).
- **Our other fields:** report number, year, month, weekday, hour, county code, district. **No day of month**, city, age or person count, which breaks our date filtering.
- **Years and lag:** 2021–2025 (verified by query); update frequency unconfirmed.
- **Threshold and gaps:** motor vehicle crashes with injury, death or damage over a set amount; private property excluded ([state rule](https://codes.ohio.gov/ohio-administrative-code/rule-4501-31-01)).
- **Terms:** the [item information](https://tims.dot.state.oh.us/ags/rest/services/Safety/2025_Crash_Locations/MapServer/info/iteminfo?f=json) calls the data "public information", with a no-warranty disclaimer. No ban, no explicit license.
- **Cost or account:** none for queries. A full date may come from a public safety CSV request, or ODOT's login-gated tool (both unconfirmed).

| Year       | 2021  | 2022  | 2023  | 2024  | 2025  |
| ---------- | ----- | ----- | ----- | ----- | ----- |
| Pedestrian | 2,439 | 2,421 | 2,588 | 2,696 | 2,662 |
| Pedalcycle | 1,162 | 1,153 | 1,305 | 1,335 | 1,352 |

Counts verified by query. A [Mahoning-area export](https://services.arcgis.com/OYwao4bWJR5ergop/arcgis/rest/services/GCAT_UPDATE_2020_2024/FeatureServer/0) has full dates and ped/bike flags for one region; its terms were not read.

### Georgia

**Rating: not usable.** No public statewide record-level source found.

- **Publisher:** the [Georgia Department of Transportation](https://www.dot.ga.gov/GDOT/Pages/CrashReporting.aspx) (GDOT) has a browser dashboard and sells individual reports; its bulk access needs a login or request (unconfirmed). No public statewide API found.
- **Metro source:** the Atlanta Regional Commission's [2020–2024 layer](https://services1.arcgis.com/Ug5xGQbHsD8zuZzM/arcgis/rest/services/Crashes2020_2024/FeatureServer/0) has one row per crash with coordinates, KABCO severity, county and city, but **no crash date or report number**. It counts 8,411 pedestrian and 2,006 bicycle crashes (verified by query).
- **Other metro layers:** single-year 2022 and 2023 layers have dates. The 2023 one also publishes people's names, which we should never request or store.
- **Threshold:** injury, death or damage over $500 (unconfirmed).
- **Terms:** none found; that is not permission.

### North Carolina

**Rating: ready.** Republishing: not stated.

- **Publisher:** NCDOT Traffic Safety Unit, [NCDOT_NonMotoristCrashes](https://www.arcgis.com/home/item.html?id=11309c4876f844a593868e742143eca4).
- **Access:** [ArcGIS REST](https://services.arcgis.com/NuWFvHYDMVmmxMeM/arcgis/rest/services/NCDOT_NonMotoristCrashes/FeatureServer/0), plus a shapefile download (not downloaded).
- **Records:** 58,328 rows, 58,323 distinct `CrashID`; only 3 lack coordinates (verified by query). Locations are manually geolocated (stated by publisher).
- **Ped/bike:** `NM_Type`: Pedestrian 39,753, Bicyclist 17,708, plus smaller classes (scooter, wheelchair, skateboard, other cyclist, which includes e-bikes).
- **Severity:** crash-level `CrashSevr`: K, A, B, C, O and Unknown, a direct KABCO match. A separate non-motorist field differs slightly.
- **Our other fields:** crash ID, date, hour only, county, city, region, road class, non-motorist age, count of non-motorists (not the same as persons involved).
- **Years and lag:** 2007–2025; about annual, last edited June 2026. 24,307 pedestrian and 9,691 bicyclist crashes since 2015 (verified by query).
- **Threshold and gaps:** a motor vehicle and death, injury or $1,000 damage ([statute](https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-4.01.html)). No off-road crashes, including parking lots and private roads (stated by publisher).
- **Terms:** no license; the item carries only a purpose statement and disclaimer. State law makes crash reports and public records available ([G.S. 132-1](https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_132/GS_132-1.html)), but the [ncdot.gov terms](https://www.ncdot.gov/about-us/how-we-operate/policy-process/Pages/terms-use.aspx) allow only non-commercial, unaltered copying of materials; whether they cover data is unconfirmed.
- **Cost or account:** none.

### Michigan

**Rating: workable statewide; seven southeast counties ready.** Republishing: restricted statewide, granted for SEMCOG.

**SEMCOG (Southeast Michigan Council of Governments), the best source**

- **Access:** [ArcGIS REST, Crash Locations 2016–2025](https://services1.arcgis.com/xUx8EjNc6egUPYWh/arcgis/rest/services/crash2025_10year/FeatureServer/0).
- **Records:** one per crash; 28 ped/bike rows lack coordinates (verified by query).
- **Ped/bike:** `PEDESTRIAN` 11,648, `BICYCLE` 8,270, 4 both (verified by query).
- **Severity:** counts of people by K, A, B and C; derive the worst, including motorists. No unknown class.
- **Our other fields:** date, time, county, city or township, jurisdiction, occupants. No age.
- **Coverage:** Livingston, Macomb, Monroe, Oakland, St. Clair, Washtenaw and Wayne only. Motor vehicle on a roadway with death, injury or $1,000 damage.
- **Terms:** the [license](https://maps-semcog.opendata.arcgis.com/pages/copyright-license-agreement) grants the right to "publish, transmit, display", but requires a SEMCOG copyright notice that reads in part "Reproduction or Use Without Permission is Prohibited", plus indemnity and Michigan law. Use is acceptance.

**Statewide**

- [Michigan DOT non-motorized layer](https://services2.arcgis.com/67lKNkQ2TO1I3lhR/arcgis/rest/services/Non_Motorized_Crashes__2011__2021/FeatureServer/28): 2011–2021 only, 24,037 pedestrian and 18,620 bicycle crashes (verified by query). Its item license states "no restrictions on the use, reproduction, or distribution", alongside copyright and indemnity language. Usable as a backfill, not for updates.
- [Michigan Traffic Crash Facts](https://www.michigantrafficcrashfacts.org/terms): 2004–2025, query tool only. Its terms allow copying only for non-commercial use with content "unaltered", and ban scraping, so it needs written permission.
- State Police data extracts are reportedly paid, about $0.25 per incident (unconfirmed, search snippet).

The City of Detroit layers derive from SEMCOG and add only 2011–2015.

### Ontario

**Rating: workable.** No provincial record-level source was found; point data exists city by city, one adapter each. Republishing is granted for the main municipal sources.

| Source                                                                                                                                                                                     | Rating     | Ped crashes | Bike crashes | Range              | Main limit                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ----------- | ------------ | ------------------ | --------------------------------------------------- |
| [Toronto killed or seriously injured](https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=motor-vehicle-collisions-involving-killed-or-seriously-injured-persons) | Ready      | 3,450       | 940          | 2006 to 2026-12-18 | Fatal and serious only                              |
| [Toronto Police, all collisions](https://services.arcgis.com/S9th0jAJ7bqgIRjw/arcgis/rest/services/Traffic_Collisions_Open_Data/FeatureServer/0)                                           | Workable   | 20,931      | 13,658       | 2014 to 2026-09-30 | No serious/minor split; 2,493 rows without location |
| [Ottawa](<https://services.arcgis.com/G6F8XLCl5KtAlZ2G/arcgis/rest/services/Traffic_Collisions_by_Location_2017-2024_(excluding_2023)/FeatureServer/0>)                                    | Workable   | 1,831       | 1,665        | 2017–2024, no 2023 | No time; annual                                     |
| [Hamilton injury collisions](https://services.arcgis.com/rYz782eMbySr2srL/arcgis/rest/services/Injury_Collisions/FeatureServer/0)                                                          | Workable   | 3,329       | 1,852        | 2011 to 2026-06-27 | License needs confirming                            |
| [York Region, municipal](https://ww8.yorkmaps.ca/arcgis/rest/services/OpenData/Collisions/MapServer/1)                                                                                     | Workable   | 1,077       | 798          | 2015 to 2026-10-01 | Severe and fatal, regional roads; no severity field |
| York Regional Police                                                                                                                                                                       | Not usable |             |              | 2021 on            | Commercial use prohibited                           |

Counts verified by query.

- **Publishers not usable:** the Ministry of Transportation and Ontario Provincial Police publish [aggregates](https://data.ontario.ca/dataset/ontario-road-safety-annual-report) only; Durham police data has no ped/bike field; Peel has dashboards only. Kitchener's layer stops in 2022.
- **Access:** ArcGIS REST, except Toronto's killed or seriously injured data (CKAN datastore).
- **Records:** coordinates on all but the Toronto Police rows noted. The Toronto severe-injury data has one row per person, so group by collision ID.
- **Ped/bike:** yes/no or count fields in every source in the table.
- **Severity:** Toronto, Ottawa and Hamilton use Fatal, Major, Minor, Minimal and None, which map cleanly. Toronto Police has only fatality counts and injury yes/no.
- **Our other fields:** date (time in some), neighbourhood or municipality. No county or region equivalent; assign per source.
- **Threshold and gaps:** generally police-reported motor vehicle collisions; Toronto excludes private property and provincial highways. Provincial police jurisdiction has no open point data.
- **Terms:** [Toronto's licence](https://www.toronto.ca/city-government/data-research-maps/open-data/open-data-licence/) and [Ottawa's](https://ottawa.ca/en/city-hall/open-transparent-and-accountable-government/open-data/open-data-licence-version-20) allow you to "Copy, modify, publish, translate, adapt, distribute or otherwise use the Information" with attribution. Toronto Police data uses the Open Government Licence – Ontario, with the same grant. York Region's licence allows publishing and commercial use. York Regional Police terms say "Any use of the information or data for commercial purposes is strictly prohibited."
- **Cost or account:** none.

### Quebec

**Rating: not usable** for a current map.

- **Publishers:** the insurance agency SAAQ, [accident reports](https://www.donneesquebec.ca/recherche/dataset/rapports-d-accident), and the City of Montreal, [road collisions](https://www.donneesquebec.ca/recherche/dataset/vmtl-collisions-routieres).
- **SAAQ:** CSV downloads for 2011–2022 with pedestrian and bicycle flags, but **no coordinates, municipality or full date** (header verified). Severity merges fatal and serious. Ped/bike counts were not checked.
- **Montreal:** one row per collision with coordinates on all 17,268 ped or bike rows; 10,722 pedestrian and 6,549 bicycle, **2012–2021 only** (verified by query). Severity: fatal, serious, light, property damage. No highways, and only police-reported motor vehicle collisions. The publisher says the Montreal and SAAQ files differ since a December 2023 revision.
- **Other:** Laval publishes street names without coordinates, ending mid-2019; Sherbrooke's layer has no ped/bike field. Nothing found for Quebec City, Gatineau or Longueuil.
- **Terms:** CC BY 4.0 on the datasets; the [portal licence page](https://www.donneesquebec.ca/licence/) says it allows others to distribute and adapt the work "même à des fins commerciales" (even commercially) with attribution.
- **Cost or account:** none.

Montreal is usable as 2012–2021 history only.

## National sources

These are fallbacks for places with nothing better. Do not load one on top of a state or province source: there is no shared report number.

### FARS (United States fatal crashes)

**Rating: ready, fatal crashes only.** Republishing: granted.

- **Publisher:** NHTSA's Fatality Analysis Reporting System (FARS), served by the Bureau of Transportation Statistics as ArcGIS layers ([data dictionary](https://doi.org/10.21949/1518753)); [final release layer](https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_Fatality_Analysis_Reporting_System_FinalRelease_Accidents/FeatureServer/0). Bulk zips also exist (not downloaded).
- **Records:** one per crash with coordinates; 129 rows in 2023 and 170 in 2024 have placeholder or null latitude (verified by query).
- **Ped/bike:** person table `A_PTYPE` 3 pedestrian, 4 cyclist, joined on state and case number. **The crash table's `PEDS` counts all non-motorists, cyclists included** ([manual](https://crashstats.nhtsa.dot.gov/Api/Public/ViewPublication/813794)).
- **Severity:** all crashes are fatal. A pedestrian or cyclist in one can have survived.
- **Our other fields:** state, county, city, date, time, road owner, person counts, age groups. No region. Case numbers are unique only within a year.
- **Years and lag:** history from 1975; these layers hold 2023 (final) and 2024 (initial). The next year arrives about April.
- **Threshold and gaps:** motor vehicle on a public way, death within 30 days ([manual](https://crashstats.nhtsa.dot.gov/Api/Public/ViewPublication/813794)). No injury, bike-only or private-property crashes.
- **Terms:** the layer says the work "is available for unrestricted public use" (verified by query).
- **Cost or account:** none.

| Year         | Pedestrian crashes | Cyclist crashes |
| ------------ | ------------------ | --------------- |
| 2023 final   | 7,406              | 1,184           |
| 2024 initial | 7,123              | 1,121           |

Counts verified by query. Pedestrians and cyclists killed in 2023: California 1,150 and 151, Texas 801 and 106, Florida 774 and 234, Oregon 101 and 17, Idaho 31 and 7.

### CRSS (United States sample)

**Rating: not usable.** NHTSA's Crash Report Sampling System is a weighted national sample with no coordinates, state or city ([manual](https://crashstats.nhtsa.dot.gov/Api/Public/ViewPublication/813796)); the absence of coordinates comes from a text search of the manual. Bulk zips only, not downloaded, so no counts.

### National Collision Database (Canada)

**Rating: not usable** for a map. Republishing: granted.

- **Publisher and access:** Transport Canada, [open data record](https://open.canada.ca/data/en/dataset/1eb9eba7-71d1-4b30-9fb1-30cbdab7e63a), CKAN API and CSV.
- **Records:** one row per person; **no coordinates, province, city or day of month** (verified by query).
- **Ped/bike and severity:** road user 3 pedestrian, 4 bicyclist; only no injury, injury or fatality.
- **Years:** 1999–2021 ([Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada)).
- **Volume, 2021:** 8,369 pedestrian and 4,652 cyclist collisions (verified by query).

The [NCDB Online tool](https://wwwapps2.tc.gc.ca/saf-sec-sur/7/ncdb-bndc/p.aspx?l=en) lists a data contact for each province and territory, useful for requests.

### Other national sources

| Source                                 | Why not usable                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| FHWA Highway Safety Information System | Selected states on request; its pages refused access, so terms are unconfirmed                  |
| NEMSIS (US ambulance records)          | Public file does not identify states; needs a data use agreement (unconfirmed, search snippets) |
| Statistics Canada                      | Aggregate death statistics, no locations                                                        |
| [BikeMaps.org](https://bikemaps.org)   | Crowdsourced, not official; data license unconfirmed                                            |

## Open questions and next steps

### Decisions for you

1. Which jurisdiction first? The recommendation is Oregon, then North Carolina.
2. Are sources without an explicit license acceptable, or only explicit grants? This decides Oregon's state layer, North Carolina, Illinois and Ohio.
3. How should "injured, severity unknown" (New York City, some Pennsylvania rows) be shown?
4. May the severity mapping gain a plain `Fatal` value for sources that do not split deaths?
5. Do you accept licenses that bind by use, with indemnity or notice requirements (Oregon Metro, SEMCOG, Michigan DOT)?

### Steps only you can take

None of these has been done.

**Recommended first**

1. Email Oregon DOT's crash data team (odottdscrashrequestgroup@odot.oregon.gov): may the public safety layer be republished on a public map, with what attribution, and is its URL stable?
2. Ask NCDOT's Traffic Safety Unit to confirm the non-motorist layer may be republished.

**Others, if you want them**

- Idaho: ask the Office of Highway Safety (ohsweb@itd.idaho.gov) for permission and an extract, and whether the REST service will return; ask LHTAC about its layers.
- British Columbia: ask ICBC (data.support@icbc.com) about republishing.
- Texas: ask the TxDOT CRIS help desk (844-274-7457); ask H-GAC about its layer.
- California: create a free TIMS account or ask SafeTREC, if you want their geocoded data.
- Florida: ask the FDOT State Safety Office or FLHSMV ((850) 617-3416) whether the layers may be republished.
- Pennsylvania: ask PennDOT about reuse, and the City of Philadelphia which terms govern.
- Georgia: ask GDOT for a bulk extract and terms; ask the Atlanta Regional Commission about reuse and dates.
- Ohio: request a public safety CSV export to get full dates.
- Michigan: accept or decline SEMCOG's license; ask State Police or Michigan Traffic Crash Facts for an extract with written permission.
- Ontario: ask Hamilton to confirm its license, York Regional Police for permission, and Ottawa about 2023.
- Quebec: request geocoded 2022 and later collisions from SAAQ or the City of Montreal.
- Optionally open the NHTSA terms and HSIS pages in a browser.

### Not verified

- Florida injury codes 0, 2, 3 and 6.
- Ohio, Pennsylvania and Georgia reporting thresholds or gaps marked unconfirmed above, and whether Pennsylvania's 2025 download has a day of month.
- NHTSA's website terms and crash API (access refused).
- Whether IDOT and Chicago records can be matched on report number.

## Scope and method

Research was done on 2026-12-29 by parallel research agents, one per group of jurisdictions, with key claims then spot-checked. All data access was read-only: metadata, counts, grouped statistics and small samples. No crash data was imported and no code changed. No accounts were created, no forms submitted, no agreements clicked and nothing paid for. Several sources treat use as acceptance of their terms (SEMCOG, Michigan DOT, ICBC, York Regional Police, Oregon Metro, New York State), and some queries ran before those terms were read.

**Searches.** Counts were not tracked for every group:

| Group                                              | Web searches                    | Also searched                                                |
| -------------------------------------------------- | ------------------------------- | ------------------------------------------------------------ |
| Oregon, Idaho                                      | 8                               | ArcGIS item search                                           |
| British Columbia                                   | 10                              | Catalog APIs                                                 |
| California, Texas, Florida, New York, Pennsylvania | Not counted                     | Portal and catalog APIs                                      |
| North Carolina, Michigan                           | 5                               | ArcGIS item search                                           |
| Illinois, Ohio, Georgia                            | 16                              | ArcGIS item search                                           |
| Ontario, Quebec                                    | Not counted; English and French | data.ontario.ca, Données Québec, Toronto and ArcGIS catalogs |
| National, Census                                   | Not counted; 13 topics          | Catalog APIs                                                 |

**Read in full or in part.** Terms quoted above were read from the linked page, item metadata or license file, some through a summarizing fetch. Manuals and data dictionaries were mostly searched for the relevant parts, not read through. Claims marked "unconfirmed" come from search snippets, inference or pages that refused access. Refused or unreachable pages were not worked around.

**Spot-checks** were rerun on headline counts (including North Carolina, Illinois, Toronto, Oregon, New York City and California) and on several license statements. For California 2025, the rerun matched the crash-level code table; the higher party-table total was not reproduced. The Pennsylvania data dictionary and the Montreal date range were not rechecked.

**Population ranking** uses the Census [Vintage 2026 state estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2026/state/totals/NST-EST2026-ALLDATA.csv): California, Texas, Florida, New York, Pennsylvania, Illinois, Ohio, Georgia, North Carolina, Michigan.
