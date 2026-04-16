# Data Setup Notes

## GHOST dataset

The public GHOST IoT dataset is available from:

- GitHub: https://github.com/gspathoulas/ghost-iot-dataset
- Dataset overview: https://vbn.aau.dk/en/datasets/ghost-iot-data-set/

Recommended local location:

- `data/raw/ghost-iot-dataset/`

The repository contains the raw dataset archive and field documentation. For Day 1, the repository download is enough to unblock the parsing pipeline. Extraction and selective preprocessing happen on Day 2 and Day 3.

## MaxMind GeoLite2 City

The GeoLite2 City database cannot be downloaded anonymously. MaxMind currently requires account signup and agreement to the GeoLite license before download.

Official links:

- Sign up: https://www.maxmind.com/en/geolite2/signup
- Download/update docs: https://support.maxmind.com/hc/en-us/articles/4408216129947-Download-and-Update-Databases

Expected local filename:

- `data/geoip/GeoLite2-City.mmdb`

## After both are available

1. Extract or inspect the dataset contents in `data/raw/ghost-iot-dataset/`
2. Place `GeoLite2-City.mmdb` in `data/geoip/`
3. Start implementing `pipeline/01_parse_pcap.py`

