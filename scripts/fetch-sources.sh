#!/usr/bin/env bash
# usage: scripts/fetch-sources.sh <raw-dir>     downloads about 1.4 GB of open data; reruns skip what is there
mkdir -p "$1" && cd "$1" || exit 1
get() { [ -s "$1" ] || curl -sfL -g -m 110 --retry 2 -o "$1" "$2" || echo "FAILED $1"; }
export -f get
export G=https://storage.googleapis.com/fao-gismgr-gaez-v5-data/DATA/GAEZ-V5/MAPSET/RES05-YLX/GAEZ-V5.RES05-YLX
export I='https://maps.isric.org/mapserv?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&CRS=EPSG:4326&BBOX=-180,-60,180,84&WIDTH=4320&HEIGHT=1728&FORMAT=GEOTIFF_INT16'
E='https://data-gis.unep-wcmc.org/server/rest/services/Bio-geographicalRegions/Resolve_Ecoregions/FeatureServer/0/query?where=1%3D1&outFields=eco_id,eco_name,biome_num,biome_name,nnh&orderByFields=objectid_1&resultRecordCount=100&maxAllowableOffset=0.03&geometryPrecision=3&outSR=4326&f=geojson'

# FAO GAEZ v5: attainable yield, rain-fed, high input. 2001-2020, and 2041-2060 under SSP3-7.0
echo WHE BRL MZE RCW RCD SRG PML WPO CSV SPO SOY GRD CHK PHB SUC COT COF COC BAN OLP OLV CIT SFL TEA | tr ' ' '\n' | xargs -P 12 -I{} bash -c '
  get {}.y.now.tif $G.HP0120.AGERA5.HIST.{}.HRLM.tif; get {}.y.fut.tif $G.FP4160.ENSEMBLE.SSP370.{}.HRLM.tif' &

# ISRIC SoilGrids: probability of each soil type. (MostProbable cannot be downsampled: the server averages class numbers.)
echo Acrisols Albeluvisols Alisols Andosols Arenosols Calcisols Cambisols Chernozems Cryosols Durisols Ferralsols Fluvisols Gleysols Gypsisols Histosols Kastanozems Leptosols Lixisols Luvisols Nitisols Phaeozems Planosols Plinthosols Podzols Regosols Solonchaks Solonetz Stagnosols Umbrisols Vertisols | tr ' ' '\n' |
  xargs -P 6 -I{} bash -c 'get wrb-{}.tif "$I&map=/map/wrb.map&COVERAGE={}"' &
for v in phh2o soc clay; do get ${v/phh2o/ph}.tif "$I&map=/map/$v.map&COVERAGE=${v}_0-5cm_mean" & done

# FAO GLW4: animals per km2, 2020
for s in CTL BFL SHP GTS PGS CHK; do get $s.live.tif https://storage.googleapis.com/fao-gismgr-glw4-2020-data/DATA/GLW4-2020/MAPSET/D-DA/GLW4-2020.D-DA.$s.tif & done

# CROPGRIDS v1.08: harvested area of 173 crops around 2020
[ -d cropgrids ] || { curl -sfL --retry 2 -o cropgrids.zip https://ndownloader.figshare.com/files/44950942 && unzip -qoj cropgrids.zip -d cropgrids || echo 'FAILED cropgrids'; } &

# WRI Aqueduct 4.0, RESOLVE ecoregions, Smithsonian volcanoes, Bird (2003) plates
get aqueduct.zip https://files.wri.org/aqueduct/aqueduct-4-0-water-risk-data.zip &
for o in 0 100 200 300 400 500 600 700 800; do get eco$o.json "$E&resultOffset=$o" & done
get volc.json 'https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes&outputFormat=application/json' &
get plates.json https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json &
wait
