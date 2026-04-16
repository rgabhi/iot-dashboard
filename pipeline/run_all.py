from pathlib import Path
import subprocess
import sys


SCRIPTS = [
    "01_parse_pcap.py",
    "02_geoip_enrich.py",
    "03_heartbeat.py",
    "04_flows.py",
    "05_tls_fingerprint.py",
    "06_anomaly_detect.py",
]


def main() -> None:
    pipeline_dir = Path(__file__).resolve().parent
    for script in SCRIPTS:
        print(f"\n--- Running {script} ---")
        subprocess.run([sys.executable, str(pipeline_dir / script)], check=True)


if __name__ == "__main__":
    main()
