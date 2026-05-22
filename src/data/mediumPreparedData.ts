import type { EventTraceStep, SageFlowDemoRunResult, VectorStreamEvent } from '../types';

export const MEDIUM_BASELINE_EVENTS: VectorStreamEvent[] = [
  {
    "event_id": "cve-2024-3400-nvd",
    "source": "nvd",
    "timestamp": "2024-04-15T12:00:00Z",
    "summary": "NVD describes CVE-2024-3400 as a PAN-OS command injection vulnerability in the GlobalProtect gateway and telemetry path that may lead to remote code execution.",
    "embedding": [
      0.999412,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.019588,
      0.006496,
      0.004997,
      0.009994
    ],
    "severity": 0.98,
    "tags": [
      "pan-os",
      "globalprotect",
      "telemetry",
      "command-injection",
      "cve-2024-3400"
    ],
    "metadata": {
      "feed": "NVD",
      "product": "PAN-OS"
    }
  },
  {
    "event_id": "pan-2024-3400-vendor",
    "source": "vendor_advisory",
    "timestamp": "2024-04-12T08:00:00Z",
    "summary": "Palo Alto Networks advisory PAN-SA-2024-0002 warns that CVE-2024-3400 in PAN-OS GlobalProtect with device telemetry enabled can allow unauthenticated command execution.",
    "embedding": [
      0.999409,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.019389,
      0.007496,
      0.004997,
      0.009994
    ],
    "severity": 0.97,
    "tags": [
      "pan-os",
      "globalprotect",
      "telemetry",
      "command-injection",
      "cve-2024-3400"
    ],
    "metadata": {
      "vendor": "Palo Alto Networks",
      "bulletin": "PAN-SA-2024-0002"
    }
  },
  {
    "event_id": "cisa-2024-3400-kev",
    "source": "cisa_kev",
    "timestamp": "2024-04-14T09:30:00Z",
    "summary": "CISA added CVE-2024-3400 to the Known Exploited Vulnerabilities catalog after reporting active exploitation against internet-facing PAN-OS appliances.",
    "embedding": [
      0.999419,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.0,
      0.0,
      0.0,
      0.019789,
      0.004497,
      0.004997,
      0.009994
    ],
    "severity": 0.99,
    "tags": [
      "pan-os",
      "globalprotect",
      "exploited",
      "kev",
      "cve-2024-3400"
    ],
    "metadata": {
      "catalog": "KEV",
      "agency": "CISA"
    }
  },
  {
    "event_id": "unit42-2024-3400-report",
    "source": "research_blog",
    "timestamp": "2024-04-16T10:00:00Z",
    "summary": "Unit 42 incident response notes observed exploitation chains for CVE-2024-3400 against PAN-OS GlobalProtect appliances and recommends immediate patching plus device telemetry review.",
    "embedding": [
      0.999441,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.019189,
      0.0,
      0.004997,
      0.009994
    ],
    "severity": 0.96,
    "tags": [
      "pan-os",
      "globalprotect",
      "telemetry",
      "exploitation",
      "cve-2024-3400"
    ],
    "metadata": {
      "publisher": "Unit 42",
      "artifact": "incident report"
    }
  },
  {
    "event_id": "cve-2024-3094-nvd",
    "source": "nvd",
    "timestamp": "2024-03-30T08:30:00Z",
    "summary": "NVD records CVE-2024-3094 as the XZ Utils backdoor that can compromise liblzma and expose downstream OpenSSH authentication flows to remote code execution.",
    "embedding": [
      0.0,
      0.999409,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.019189,
      0.007995,
      0.004997,
      0.009994
    ],
    "severity": 0.96,
    "tags": [
      "xz-utils",
      "liblzma",
      "supply-chain",
      "ssh-backdoor",
      "cve-2024-3094"
    ],
    "metadata": {
      "feed": "NVD",
      "package": "xz-utils"
    }
  },
  {
    "event_id": "redhat-2024-3094-advisory",
    "source": "vendor_advisory",
    "timestamp": "2024-03-29T10:00:00Z",
    "summary": "Red Hat security guidance for CVE-2024-3094 explains that malicious XZ Utils packages introduced a backdoor in liblzma and recommends downgrading affected builds.",
    "embedding": [
      0.0,
      0.999446,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.01859,
      0.003498,
      0.004997,
      0.009994
    ],
    "severity": 0.93,
    "tags": [
      "xz-utils",
      "liblzma",
      "supply-chain",
      "ssh-backdoor",
      "cve-2024-3094"
    ],
    "metadata": {
      "vendor": "Red Hat",
      "package": "xz-utils"
    }
  },
  {
    "event_id": "cisa-2024-3094-alert",
    "source": "cisa_alert",
    "timestamp": "2024-03-29T14:00:00Z",
    "summary": "CISA alert AA24-084A covers the XZ Utils compromise and advises defenders to hunt for tampered OpenSSH authentication behavior on Linux servers.",
    "embedding": [
      0.0,
      0.999445,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.0,
      0.018989,
      0.0,
      0.004997,
      0.009994
    ],
    "severity": 0.95,
    "tags": [
      "xz-utils",
      "liblzma",
      "supply-chain",
      "ssh-backdoor",
      "cve-2024-3094"
    ],
    "metadata": {
      "agency": "CISA",
      "alert": "AA24-084A"
    }
  },
  {
    "event_id": "freund-2024-3094-analysis",
    "source": "research_blog",
    "timestamp": "2024-03-30T12:15:00Z",
    "summary": "Public technical analysis of CVE-2024-3094 highlights that the XZ Utils backdoor modifies liblzma code paths used by OpenSSH authentication and should be treated as a supply-chain compromise.",
    "embedding": [
      0.0,
      0.999431,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.018789,
      0.005997,
      0.004997,
      0.009994
    ],
    "severity": 0.94,
    "tags": [
      "xz-utils",
      "liblzma",
      "supply-chain",
      "openssh",
      "cve-2024-3094"
    ],
    "metadata": {
      "publisher": "Open source disclosure",
      "artifact": "technical analysis"
    }
  },
  {
    "event_id": "cve-2024-6387-nvd",
    "source": "nvd",
    "timestamp": "2024-07-01T11:00:00Z",
    "summary": "NVD describes CVE-2024-6387, regreSSHion, as a signal-handler race in OpenSSH server that can lead to unauthenticated remote code execution on glibc-based systems.",
    "embedding": [
      0.0,
      0.0,
      0.999416,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.019389,
      0.006496,
      0.004997,
      0.009994
    ],
    "severity": 0.97,
    "tags": [
      "openssh",
      "regresshion",
      "signal-race",
      "sshd",
      "cve-2024-6387"
    ],
    "metadata": {
      "feed": "NVD",
      "product": "OpenSSH"
    }
  },
  {
    "event_id": "qualys-2024-6387-research",
    "source": "research_blog",
    "timestamp": "2024-07-03T09:00:00Z",
    "summary": "Qualys research shows how regreSSHion can be exploited on exposed OpenSSH servers and recommends rapid patching plus internet-exposure review.",
    "embedding": [
      0.0,
      0.0,
      0.999419,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.0,
      0.0,
      0.019389,
      0.005997,
      0.004997,
      0.009994
    ],
    "severity": 0.97,
    "tags": [
      "openssh",
      "regresshion",
      "signal-race",
      "sshd",
      "cve-2024-6387"
    ],
    "metadata": {
      "publisher": "Qualys",
      "artifact": "research bulletin"
    }
  },
  {
    "event_id": "ubuntu-2024-6387-notice",
    "source": "vendor_advisory",
    "timestamp": "2024-07-04T07:30:00Z",
    "summary": "Ubuntu published a security notice for CVE-2024-6387 with affected OpenSSH package versions and patched releases for supported distributions.",
    "embedding": [
      0.0,
      0.0,
      0.999448,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.01879,
      0.001499,
      0.004997,
      0.009994
    ],
    "severity": 0.94,
    "tags": [
      "openssh",
      "regresshion",
      "signal-race",
      "sshd",
      "cve-2024-6387"
    ],
    "metadata": {
      "vendor": "Ubuntu",
      "product": "OpenSSH"
    }
  },
  {
    "event_id": "debian-2024-6387-tracker",
    "source": "vendor_advisory",
    "timestamp": "2024-07-04T10:45:00Z",
    "summary": "Debian tracking entries for CVE-2024-6387 mark vulnerable OpenSSH releases and document package updates for supported branches.",
    "embedding": [
      0.0,
      0.0,
      0.999448,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.01839,
      0.003998,
      0.004997,
      0.009994
    ],
    "severity": 0.92,
    "tags": [
      "openssh",
      "regresshion",
      "signal-race",
      "package-fix",
      "cve-2024-6387"
    ],
    "metadata": {
      "vendor": "Debian",
      "artifact": "security tracker"
    }
  },
  {
    "event_id": "cve-2024-4577-nvd",
    "source": "nvd",
    "timestamp": "2024-06-07T06:00:00Z",
    "summary": "NVD describes CVE-2024-4577 as a PHP-CGI argument injection issue on Windows locales that can allow remote code execution under common deployment patterns.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.999445,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.018989,
      0.0005,
      0.004997,
      0.009994
    ],
    "severity": 0.95,
    "tags": [
      "php",
      "php-cgi",
      "windows",
      "argument-injection",
      "cve-2024-4577"
    ],
    "metadata": {
      "feed": "NVD",
      "product": "PHP"
    }
  },
  {
    "event_id": "php-2024-4577-advisory",
    "source": "vendor_advisory",
    "timestamp": "2024-06-07T07:30:00Z",
    "summary": "The PHP project released fixes for CVE-2024-4577 and warned that CGI deployments on Windows with certain code pages can be exposed to argument injection.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.999431,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.018789,
      0.005997,
      0.004997,
      0.009994
    ],
    "severity": 0.94,
    "tags": [
      "php",
      "php-cgi",
      "windows",
      "argument-injection",
      "cve-2024-4577"
    ],
    "metadata": {
      "vendor": "PHP",
      "artifact": "security release"
    }
  },
  {
    "event_id": "cisa-2024-4577-kev",
    "source": "cisa_kev",
    "timestamp": "2024-06-12T09:00:00Z",
    "summary": "CISA added CVE-2024-4577 to KEV after public exploitation reports against exposed PHP-CGI services on Windows hosts.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.999415,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.0,
      0.0,
      0.0,
      0.019589,
      0.005996,
      0.004997,
      0.009994
    ],
    "severity": 0.98,
    "tags": [
      "php",
      "php-cgi",
      "windows",
      "kev",
      "cve-2024-4577"
    ],
    "metadata": {
      "catalog": "KEV",
      "agency": "CISA"
    }
  },
  {
    "event_id": "watchtowr-2024-4577-analysis",
    "source": "research_blog",
    "timestamp": "2024-06-12T12:00:00Z",
    "summary": "Public exploit analysis for CVE-2024-4577 shows that PHP-CGI on Windows can be coerced into remote command execution via crafted argument injection requests.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.999441,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.019189,
      0.0,
      0.004997,
      0.009994
    ],
    "severity": 0.96,
    "tags": [
      "php",
      "php-cgi",
      "windows",
      "rce",
      "cve-2024-4577"
    ],
    "metadata": {
      "publisher": "watchTowr",
      "artifact": "exploit analysis"
    }
  },
  {
    "event_id": "cve-2024-21762-nvd",
    "source": "nvd",
    "timestamp": "2024-02-08T08:00:00Z",
    "summary": "NVD records CVE-2024-21762 as an out-of-bounds write in Fortinet FortiOS and FortiProxy SSL-VPN that can lead to remote code execution.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.999427,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.019389,
      0.004497,
      0.004997,
      0.009994
    ],
    "severity": 0.97,
    "tags": [
      "fortios",
      "fortiproxy",
      "ssl-vpn",
      "out-of-bounds-write",
      "cve-2024-21762"
    ],
    "metadata": {
      "feed": "NVD",
      "product": "FortiOS"
    }
  },
  {
    "event_id": "fortinet-2024-21762-advisory",
    "source": "vendor_advisory",
    "timestamp": "2024-02-08T09:00:00Z",
    "summary": "Fortinet advisory FG-IR-24-015 warns that CVE-2024-21762 in FortiOS SSL-VPN can enable unauthenticated code execution and provides fixed firmware versions.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.999413,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.019189,
      0.007496,
      0.004997,
      0.009994
    ],
    "severity": 0.96,
    "tags": [
      "fortios",
      "fortiproxy",
      "ssl-vpn",
      "firmware-fix",
      "cve-2024-21762"
    ],
    "metadata": {
      "vendor": "Fortinet",
      "bulletin": "FG-IR-24-015"
    }
  },
  {
    "event_id": "cisa-2024-21762-kev",
    "source": "cisa_kev",
    "timestamp": "2024-02-09T10:15:00Z",
    "summary": "CISA listed CVE-2024-21762 in KEV, signaling active exploitation risk for internet-facing FortiOS and FortiProxy SSL-VPN deployments.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.999423,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.0,
      0.019789,
      0.003498,
      0.004997,
      0.009994
    ],
    "severity": 0.99,
    "tags": [
      "fortios",
      "fortiproxy",
      "ssl-vpn",
      "kev",
      "cve-2024-21762"
    ],
    "metadata": {
      "catalog": "KEV",
      "agency": "CISA"
    }
  },
  {
    "event_id": "arcticwolf-2024-21762-analysis",
    "source": "research_blog",
    "timestamp": "2024-02-12T11:30:00Z",
    "summary": "Incident response analysis for CVE-2024-21762 emphasizes urgent patching of FortiOS SSL-VPN edge nodes and validation of exposure on remote access gateways.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.99943,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.018989,
      0.005497,
      0.004997,
      0.009994
    ],
    "severity": 0.95,
    "tags": [
      "fortios",
      "fortiproxy",
      "ssl-vpn",
      "edge-gateway",
      "cve-2024-21762"
    ],
    "metadata": {
      "publisher": "Arctic Wolf",
      "artifact": "incident response note"
    }
  },
  {
    "event_id": "cve-2024-27198-nvd",
    "source": "nvd",
    "timestamp": "2024-03-04T07:45:00Z",
    "summary": "NVD describes CVE-2024-27198 as an authentication bypass in JetBrains TeamCity that can give remote attackers administrative control over CI servers.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.999434,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.019389,
      0.002499,
      0.004997,
      0.009994
    ],
    "severity": 0.97,
    "tags": [
      "teamcity",
      "ci-cd",
      "auth-bypass",
      "build-server",
      "cve-2024-27198"
    ],
    "metadata": {
      "feed": "NVD",
      "product": "TeamCity"
    }
  },
  {
    "event_id": "jetbrains-2024-27198-advisory",
    "source": "vendor_advisory",
    "timestamp": "2024-03-04T08:10:00Z",
    "summary": "JetBrains security advisory for CVE-2024-27198 documents authentication bypass risk in TeamCity and recommends immediate upgrade of exposed build servers.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.999441,
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.024986,
      0.019189,
      0.0005,
      0.004997,
      0.009994
    ],
    "severity": 0.96,
    "tags": [
      "teamcity",
      "ci-cd",
      "auth-bypass",
      "build-server",
      "cve-2024-27198"
    ],
    "metadata": {
      "vendor": "JetBrains",
      "artifact": "security advisory"
    }
  },
  {
    "event_id": "cisa-2024-27198-kev",
    "source": "cisa_kev",
    "timestamp": "2024-03-07T09:00:00Z",
    "summary": "CISA added CVE-2024-27198 to KEV after exploitation concerns around publicly reachable TeamCity instances that manage CI and deployment credentials.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.999431,
      0.0,
      0.0,
      0.024986,
      0.0,
      0.0,
      0.0,
      0.019589,
      0.001999,
      0.004997,
      0.009994
    ],
    "severity": 0.98,
    "tags": [
      "teamcity",
      "ci-cd",
      "auth-bypass",
      "kev",
      "cve-2024-27198"
    ],
    "metadata": {
      "catalog": "KEV",
      "agency": "CISA"
    }
  },
  {
    "event_id": "rapid7-2024-27198-analysis",
    "source": "research_blog",
    "timestamp": "2024-03-08T10:30:00Z",
    "summary": "Public analysis of CVE-2024-27198 explains how TeamCity authentication bypass can expose build pipelines, credentials, and deployment automation to remote takeover.",
    "embedding": [
      0.0,
      0.0,
      0.0,
      0.0,
      0.0,
      0.999417,
      0.0,
      0.0,
      0.0,
      0.024985,
      0.0,
      0.0,
      0.018989,
      0.007496,
      0.004997,
      0.009994
    ],
    "severity": 0.95,
    "tags": [
      "teamcity",
      "ci-cd",
      "auth-bypass",
      "credential-exposure",
      "cve-2024-27198"
    ],
    "metadata": {
      "publisher": "Rapid7",
      "artifact": "technical analysis"
    }
  }
];

export const MEDIUM_BASELINE_TRACE: EventTraceStep[] = [
  {
    "eventId": "cve-2024-3400-nvd",
    "clusterId": "cluster-1",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-3400-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 1,
    "note": "nvd ?? cve-2024-3400-nvd ???? vector runtime???? cluster-1 ? 1 ????"
  },
  {
    "eventId": "pan-2024-3400-vendor",
    "clusterId": "cluster-1",
    "clusterSize": 2,
    "noveltyScore": 0.0,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-3400-nvd"
    ],
    "windowSize": 2,
    "note": "vendor_advisory ?? pan-2024-3400-vendor ???? vector runtime???? cluster-1 ? 2 ????"
  },
  {
    "eventId": "cisa-2024-3400-kev",
    "clusterId": "cluster-1",
    "clusterSize": 3,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-cisa-2024-3400-kev"
    ],
    "nearestNeighborIds": [
      "cve-2024-3400-nvd",
      "pan-2024-3400-vendor"
    ],
    "windowSize": 3,
    "note": "cisa_kev ?? cisa-2024-3400-kev ???? vector runtime???? cluster-1 ? 3 ????"
  },
  {
    "eventId": "unit42-2024-3400-report",
    "clusterId": "cluster-1",
    "clusterSize": 4,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-unit42-2024-3400-report"
    ],
    "nearestNeighborIds": [
      "cve-2024-3400-nvd",
      "cisa-2024-3400-kev",
      "pan-2024-3400-vendor"
    ],
    "windowSize": 4,
    "note": "research_blog ?? unit42-2024-3400-report ???? vector runtime???? cluster-1 ? 4 ????"
  },
  {
    "eventId": "cve-2024-3094-nvd",
    "clusterId": "cluster-1",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-3094-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 5,
    "note": "nvd ?? cve-2024-3094-nvd ???? vector runtime???? cluster-1 ? 1 ????"
  },
  {
    "eventId": "redhat-2024-3094-advisory",
    "clusterId": "cluster-1",
    "clusterSize": 2,
    "noveltyScore": 0.0,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-3094-nvd"
    ],
    "windowSize": 6,
    "note": "vendor_advisory ?? redhat-2024-3094-advisory ???? vector runtime???? cluster-1 ? 2 ????"
  },
  {
    "eventId": "cisa-2024-3094-alert",
    "clusterId": "cluster-1",
    "clusterSize": 3,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-cisa-2024-3094-alert"
    ],
    "nearestNeighborIds": [
      "redhat-2024-3094-advisory",
      "cve-2024-3094-nvd"
    ],
    "windowSize": 7,
    "note": "cisa_alert ?? cisa-2024-3094-alert ???? vector runtime???? cluster-1 ? 3 ????"
  },
  {
    "eventId": "freund-2024-3094-analysis",
    "clusterId": "cluster-1",
    "clusterSize": 4,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-freund-2024-3094-analysis"
    ],
    "nearestNeighborIds": [
      "cve-2024-3094-nvd",
      "redhat-2024-3094-advisory",
      "cisa-2024-3094-alert"
    ],
    "windowSize": 8,
    "note": "research_blog ?? freund-2024-3094-analysis ???? vector runtime???? cluster-1 ? 4 ????"
  },
  {
    "eventId": "cve-2024-6387-nvd",
    "clusterId": "cluster-3",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-6387-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 9,
    "note": "nvd ?? cve-2024-6387-nvd ???? vector runtime???? cluster-3 ? 1 ????"
  },
  {
    "eventId": "qualys-2024-6387-research",
    "clusterId": "cluster-3",
    "clusterSize": 2,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-6387-nvd"
    ],
    "windowSize": 10,
    "note": "research_blog ?? qualys-2024-6387-research ???? vector runtime???? cluster-3 ? 2 ????"
  },
  {
    "eventId": "ubuntu-2024-6387-notice",
    "clusterId": "cluster-3",
    "clusterSize": 3,
    "noveltyScore": 0.0,
    "emittedInsightIds": [
      "correlated-ubuntu-2024-6387-notice"
    ],
    "nearestNeighborIds": [
      "cve-2024-6387-nvd",
      "qualys-2024-6387-research"
    ],
    "windowSize": 11,
    "note": "vendor_advisory ?? ubuntu-2024-6387-notice ???? vector runtime???? cluster-3 ? 3 ????"
  },
  {
    "eventId": "debian-2024-6387-tracker",
    "clusterId": "cluster-3",
    "clusterSize": 4,
    "noveltyScore": 0.0,
    "emittedInsightIds": [
      "correlated-debian-2024-6387-tracker"
    ],
    "nearestNeighborIds": [
      "cve-2024-6387-nvd",
      "ubuntu-2024-6387-notice",
      "qualys-2024-6387-research"
    ],
    "windowSize": 12,
    "note": "vendor_advisory ?? debian-2024-6387-tracker ???? vector runtime???? cluster-3 ? 4 ????"
  },
  {
    "eventId": "cve-2024-4577-nvd",
    "clusterId": "cluster-3",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-4577-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 13,
    "note": "nvd ?? cve-2024-4577-nvd ???? vector runtime???? cluster-3 ? 1 ????"
  },
  {
    "eventId": "php-2024-4577-advisory",
    "clusterId": "cluster-3",
    "clusterSize": 2,
    "noveltyScore": 0.0,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-4577-nvd"
    ],
    "windowSize": 14,
    "note": "vendor_advisory ?? php-2024-4577-advisory ???? vector runtime???? cluster-3 ? 2 ????"
  },
  {
    "eventId": "cisa-2024-4577-kev",
    "clusterId": "cluster-3",
    "clusterSize": 3,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-cisa-2024-4577-kev"
    ],
    "nearestNeighborIds": [
      "cve-2024-4577-nvd",
      "php-2024-4577-advisory"
    ],
    "windowSize": 15,
    "note": "cisa_kev ?? cisa-2024-4577-kev ???? vector runtime???? cluster-3 ? 3 ????"
  },
  {
    "eventId": "watchtowr-2024-4577-analysis",
    "clusterId": "cluster-3",
    "clusterSize": 4,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-watchtowr-2024-4577-analysis"
    ],
    "nearestNeighborIds": [
      "cve-2024-4577-nvd",
      "php-2024-4577-advisory",
      "cisa-2024-4577-kev"
    ],
    "windowSize": 16,
    "note": "research_blog ?? watchtowr-2024-4577-analysis ???? vector runtime???? cluster-3 ? 4 ????"
  },
  {
    "eventId": "cve-2024-21762-nvd",
    "clusterId": "cluster-1",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-21762-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 17,
    "note": "nvd ?? cve-2024-21762-nvd ???? vector runtime???? cluster-1 ? 1 ????"
  },
  {
    "eventId": "fortinet-2024-21762-advisory",
    "clusterId": "cluster-1",
    "clusterSize": 2,
    "noveltyScore": 0.0,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-21762-nvd"
    ],
    "windowSize": 18,
    "note": "vendor_advisory ?? fortinet-2024-21762-advisory ???? vector runtime???? cluster-1 ? 2 ????"
  },
  {
    "eventId": "cisa-2024-21762-kev",
    "clusterId": "cluster-1",
    "clusterSize": 3,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-cisa-2024-21762-kev"
    ],
    "nearestNeighborIds": [
      "cve-2024-21762-nvd",
      "fortinet-2024-21762-advisory"
    ],
    "windowSize": 19,
    "note": "cisa_kev ?? cisa-2024-21762-kev ???? vector runtime???? cluster-1 ? 3 ????"
  },
  {
    "eventId": "arcticwolf-2024-21762-analysis",
    "clusterId": "cluster-1",
    "clusterSize": 4,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-arcticwolf-2024-21762-analysis"
    ],
    "nearestNeighborIds": [
      "cve-2024-21762-nvd",
      "fortinet-2024-21762-advisory",
      "cisa-2024-21762-kev"
    ],
    "windowSize": 20,
    "note": "research_blog ?? arcticwolf-2024-21762-analysis ???? vector runtime???? cluster-1 ? 4 ????"
  },
  {
    "eventId": "cve-2024-27198-nvd",
    "clusterId": "cluster-2",
    "clusterSize": 1,
    "noveltyScore": 1.0,
    "emittedInsightIds": [
      "emerging-cve-2024-27198-nvd"
    ],
    "nearestNeighborIds": [],
    "windowSize": 21,
    "note": "nvd ?? cve-2024-27198-nvd ???? vector runtime???? cluster-2 ? 1 ????"
  },
  {
    "eventId": "jetbrains-2024-27198-advisory",
    "clusterId": "cluster-2",
    "clusterSize": 2,
    "noveltyScore": 0.0,
    "emittedInsightIds": [],
    "nearestNeighborIds": [
      "cve-2024-27198-nvd"
    ],
    "windowSize": 22,
    "note": "vendor_advisory ?? jetbrains-2024-27198-advisory ???? vector runtime???? cluster-2 ? 2 ????"
  },
  {
    "eventId": "cisa-2024-27198-kev",
    "clusterId": "cluster-2",
    "clusterSize": 3,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-cisa-2024-27198-kev"
    ],
    "nearestNeighborIds": [
      "cve-2024-27198-nvd",
      "jetbrains-2024-27198-advisory"
    ],
    "windowSize": 23,
    "note": "cisa_kev ?? cisa-2024-27198-kev ???? vector runtime???? cluster-2 ? 3 ????"
  },
  {
    "eventId": "rapid7-2024-27198-analysis",
    "clusterId": "cluster-2",
    "clusterSize": 4,
    "noveltyScore": 0.0006,
    "emittedInsightIds": [
      "correlated-rapid7-2024-27198-analysis"
    ],
    "nearestNeighborIds": [
      "cve-2024-27198-nvd",
      "jetbrains-2024-27198-advisory",
      "cisa-2024-27198-kev"
    ],
    "windowSize": 24,
    "note": "research_blog ?? rapid7-2024-27198-analysis ???? vector runtime???? cluster-2 ? 4 ????"
  }
];

export const MEDIUM_BASELINE_RUN_RESULT: SageFlowDemoRunResult = {
  "processed_event_count": 24,
  "insight_count": 18,
  "insights": [
    {
      "insight_id": "emerging-cve-2024-3400-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-3400-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-3400-nvd",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-cisa-2024-3400-kev",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 3 条相似事件，来源覆盖 cisa_kev, nvd, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "cisa-2024-3400-kev",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "cve-2024-3400-nvd",
        "pan-2024-3400-vendor"
      ]
    },
    {
      "insight_id": "correlated-unit42-2024-3400-report",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 4 条相似事件，来源覆盖 cisa_kev, nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "unit42-2024-3400-report",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "cve-2024-3400-nvd",
        "cisa-2024-3400-kev",
        "pan-2024-3400-vendor"
      ]
    },
    {
      "insight_id": "emerging-cve-2024-3094-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-3094-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-3094-nvd",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-cisa-2024-3094-alert",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 3 条相似事件，来源覆盖 cisa_alert, nvd, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "cisa-2024-3094-alert",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "redhat-2024-3094-advisory",
        "cve-2024-3094-nvd"
      ]
    },
    {
      "insight_id": "correlated-freund-2024-3094-analysis",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 4 条相似事件，来源覆盖 cisa_alert, nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "freund-2024-3094-analysis",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "cve-2024-3094-nvd",
        "redhat-2024-3094-advisory",
        "cisa-2024-3094-alert"
      ]
    },
    {
      "insight_id": "emerging-cve-2024-6387-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-6387-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-6387-nvd",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-ubuntu-2024-6387-notice",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-3 已聚合 3 条相似事件，来源覆盖 nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "ubuntu-2024-6387-notice",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": [
        "cve-2024-6387-nvd",
        "qualys-2024-6387-research"
      ]
    },
    {
      "insight_id": "correlated-debian-2024-6387-tracker",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-3 已聚合 4 条相似事件，来源覆盖 nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "debian-2024-6387-tracker",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": [
        "cve-2024-6387-nvd",
        "ubuntu-2024-6387-notice",
        "qualys-2024-6387-research"
      ]
    },
    {
      "insight_id": "emerging-cve-2024-4577-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-4577-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-4577-nvd",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-cisa-2024-4577-kev",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-3 已聚合 3 条相似事件，来源覆盖 cisa_kev, nvd, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "cisa-2024-4577-kev",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": [
        "cve-2024-4577-nvd",
        "php-2024-4577-advisory"
      ]
    },
    {
      "insight_id": "correlated-watchtowr-2024-4577-analysis",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-3 已聚合 4 条相似事件，来源覆盖 cisa_kev, nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "watchtowr-2024-4577-analysis",
      "related_cluster_id": "cluster-3",
      "supporting_neighbor_ids": [
        "cve-2024-4577-nvd",
        "php-2024-4577-advisory",
        "cisa-2024-4577-kev"
      ]
    },
    {
      "insight_id": "emerging-cve-2024-21762-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-21762-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-21762-nvd",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-cisa-2024-21762-kev",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 3 条相似事件，来源覆盖 cisa_kev, nvd, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "cisa-2024-21762-kev",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "cve-2024-21762-nvd",
        "fortinet-2024-21762-advisory"
      ]
    },
    {
      "insight_id": "correlated-arcticwolf-2024-21762-analysis",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-1 已聚合 4 条相似事件，来源覆盖 cisa_kev, nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "arcticwolf-2024-21762-analysis",
      "related_cluster_id": "cluster-1",
      "supporting_neighbor_ids": [
        "cve-2024-21762-nvd",
        "fortinet-2024-21762-advisory",
        "cisa-2024-21762-kev"
      ]
    },
    {
      "insight_id": "emerging-cve-2024-27198-nvd",
      "insight_type": "emerging_pattern",
      "title": "vector runtime 暴露出新的高风险漏洞主题",
      "summary": "事件 cve-2024-27198-nvd 的新颖度为 1.00，尚未被现有热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。",
      "severity": "critical",
      "related_event_id": "cve-2024-27198-nvd",
      "related_cluster_id": "cluster-2",
      "supporting_neighbor_ids": []
    },
    {
      "insight_id": "correlated-cisa-2024-27198-kev",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-2 已聚合 3 条相似事件，来源覆盖 cisa_kev, nvd, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "cisa-2024-27198-kev",
      "related_cluster_id": "cluster-2",
      "supporting_neighbor_ids": [
        "cve-2024-27198-nvd",
        "jetbrains-2024-27198-advisory"
      ]
    },
    {
      "insight_id": "correlated-rapid7-2024-27198-analysis",
      "insight_type": "correlated_vulnerability",
      "title": "vector runtime 聚合出跨源漏洞证据簇",
      "summary": "cluster-2 已聚合 4 条相似事件，来源覆盖 cisa_kev, nvd, research_blog, vendor_advisory，可直接作为 upper layer 的漏洞快照合同输入给后续归因、修复建议或生成式解释节点。",
      "severity": "high",
      "related_event_id": "rapid7-2024-27198-analysis",
      "related_cluster_id": "cluster-2",
      "supporting_neighbor_ids": [
        "cve-2024-27198-nvd",
        "jetbrains-2024-27198-advisory",
        "cisa-2024-27198-kev"
      ]
    }
  ],
  "final_snapshot": {
    "generated_at": "2024-03-08T10:30:00Z",
    "window_size": 24,
    "cluster_count": 6,
    "latest_event_id": "rapid7-2024-27198-analysis",
    "hot_clusters": [
      {
        "cluster_id": "cluster-4",
        "size": 4,
        "average_severity": 0.975,
        "member_ids": [
          "cve-2024-3400-nvd",
          "pan-2024-3400-vendor",
          "cisa-2024-3400-kev",
          "unit42-2024-3400-report"
        ],
        "top_tags": [
          "pan-os",
          "globalprotect",
          "cve-2024-3400"
        ],
        "source_breakdown": {
          "nvd": 1,
          "vendor_advisory": 1,
          "cisa_kev": 1,
          "research_blog": 1
        }
      },
      {
        "cluster_id": "cluster-1",
        "size": 4,
        "average_severity": 0.9675,
        "member_ids": [
          "cve-2024-21762-nvd",
          "fortinet-2024-21762-advisory",
          "cisa-2024-21762-kev",
          "arcticwolf-2024-21762-analysis"
        ],
        "top_tags": [
          "fortios",
          "fortiproxy",
          "ssl-vpn"
        ],
        "source_breakdown": {
          "nvd": 1,
          "vendor_advisory": 1,
          "cisa_kev": 1,
          "research_blog": 1
        }
      },
      {
        "cluster_id": "cluster-2",
        "size": 4,
        "average_severity": 0.965,
        "member_ids": [
          "cve-2024-27198-nvd",
          "jetbrains-2024-27198-advisory",
          "cisa-2024-27198-kev",
          "rapid7-2024-27198-analysis"
        ],
        "top_tags": [
          "teamcity",
          "ci-cd",
          "auth-bypass"
        ],
        "source_breakdown": {
          "nvd": 1,
          "vendor_advisory": 1,
          "cisa_kev": 1,
          "research_blog": 1
        }
      },
      {
        "cluster_id": "cluster-5",
        "size": 4,
        "average_severity": 0.9575,
        "member_ids": [
          "cve-2024-4577-nvd",
          "php-2024-4577-advisory",
          "cisa-2024-4577-kev",
          "watchtowr-2024-4577-analysis"
        ],
        "top_tags": [
          "php",
          "php-cgi",
          "windows"
        ],
        "source_breakdown": {
          "nvd": 1,
          "vendor_advisory": 1,
          "cisa_kev": 1,
          "research_blog": 1
        }
      },
      {
        "cluster_id": "cluster-6",
        "size": 4,
        "average_severity": 0.95,
        "member_ids": [
          "cve-2024-6387-nvd",
          "qualys-2024-6387-research",
          "ubuntu-2024-6387-notice",
          "debian-2024-6387-tracker"
        ],
        "top_tags": [
          "openssh",
          "regresshion",
          "signal-race"
        ],
        "source_breakdown": {
          "nvd": 1,
          "research_blog": 1,
          "vendor_advisory": 2
        }
      },
      {
        "cluster_id": "cluster-3",
        "size": 4,
        "average_severity": 0.945,
        "member_ids": [
          "cve-2024-3094-nvd",
          "redhat-2024-3094-advisory",
          "cisa-2024-3094-alert",
          "freund-2024-3094-analysis"
        ],
        "top_tags": [
          "xz-utils",
          "liblzma",
          "supply-chain"
        ],
        "source_breakdown": {
          "nvd": 1,
          "vendor_advisory": 1,
          "cisa_alert": 1,
          "research_blog": 1
        }
      }
    ],
    "source_breakdown": {
      "nvd": 6,
      "vendor_advisory": 7,
      "cisa_kev": 4,
      "research_blog": 6,
      "cisa_alert": 1
    }
  }
};
