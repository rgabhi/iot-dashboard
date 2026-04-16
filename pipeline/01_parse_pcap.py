from pathlib import Path


def main() -> None:
    raw_dir = Path(__file__).resolve().parent.parent / "data" / "raw"
    processed_dir = Path(__file__).resolve().parent.parent / "data" / "processed"
    processed_dir.mkdir(parents=True, exist_ok=True)

    print("PCAP parser scaffold ready.")
    print(f"Expected raw input directory: {raw_dir}")
    print(f"Expected processed output directory: {processed_dir}")
    print("Next step: implement packet extraction once sample PCAP files are downloaded.")


if __name__ == "__main__":
    main()

