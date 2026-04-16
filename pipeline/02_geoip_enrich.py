from pathlib import Path


def main() -> None:
    geo_dir = Path(__file__).resolve().parent.parent / "data" / "geoip"
    print("GeoIP enrichment scaffold ready.")
    print(f"Place GeoLite2 City database in: {geo_dir}")


if __name__ == "__main__":
    main()

