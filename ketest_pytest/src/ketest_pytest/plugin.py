"""KeTest pytest plugin — auto-upload test reports to KeTest platform.

Usage:
    pip install ketest-pytest

    # pytest.ini
    [pytest]
    ketest_url = http://localhost:8087
    ketest_token = your_token
    ketest_project_id = 1

Or set env vars:
    KETEST_URL=http://localhost:8087
    KETEST_TOKEN=your_token
    KETEST_PROJECT_ID=1
"""

from __future__ import annotations

import os
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from urllib import request as urllib_request
from urllib.error import URLError


def pytest_addoption(parser):
    parser.addini("ketest_url", "KeTest platform URL", default="http://localhost:8087")
    parser.addini("ketest_token", "KeTest bearer token", default="")
    parser.addini("ketest_project_id", "KeTest project id", default="")


def _get_cfg(config, key: str, default: str = "") -> str:
    """Read config from pytest.ini or env var (env wins)."""
    env_key = f"KETEST_{key.upper()}"
    env_val = os.environ.get(env_key)
    if env_val:
        return env_val
    try:
        ini_val = config.getini(f"ketest_{key}")
        if ini_val:
            return str(ini_val)
    except (ValueError, AttributeError):
        pass
    return default


def _build_xml(stats) -> str:
    """Build JUnit XML from pytest terminal stats."""
    root = ET.Element("testsuite")
    total = 0
    failures = 0
    errors = 0
    skipped = 0
    passed = 0

    for status, tests in stats.items():
        for test in tests:
            total += 1
            tc = ET.SubElement(root, "testcase")
            # Extract test location
            node_id = getattr(test, "node_id", str(test))
            tc.set("name", node_id)
            tc.set("classname", node_id.rsplit("::", 1)[0] if "::" in node_id else "")
            tc.set("time", str(getattr(test, "duration", 0)))

            if status == "passed":
                passed += 1
            elif status == "failed":
                failures += 1
                fail_el = ET.SubElement(tc, "failure")
                longrepr = getattr(test, "longrepr", None)
                if longrepr is not None:
                    fail_el.set("message", str(longrepr).split("\n")[0][:200])
                    fail_el.text = str(longrepr)[:2000]
            elif status == "skipped":
                skipped += 1
                ET.SubElement(tc, "skipped")
            elif status == "error":
                errors += 1
                err_el = ET.SubElement(tc, "error")
                longrepr = getattr(test, "longrepr", None)
                if longrepr is not None:
                    err_el.set("message", str(longrepr).split("\n")[0][:200])

    root.set("name", "ketest-pytest")
    root.set("tests", str(total))
    root.set("failures", str(failures))
    root.set("errors", str(errors))
    root.set("skipped", str(skipped))
    root.set("time", "0")
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def _upload_report(url: str, token: str, project_id: str, xml_bytes: bytes) -> str:
    """Upload JUnit XML to KeTest via multipart/form-data."""
    boundary = "----KetestBoundary" + datetime.now().strftime("%f")
    filename = f"report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xml"

    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="project_id"\r\n\r\n'
        f"{project_id}\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: application/xml\r\n\r\n"
    ).encode("utf-8") + xml_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib_request.Request(
        f"{url.rstrip('/')}/api/test-reports/upload",
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )

    try:
        resp = urllib_request.urlopen(req, timeout=30)
        return resp.read().decode("utf-8")
    except URLError as e:
        return f"Upload failed: {e}"


def pytest_terminal_summary(terminalreporter, exitstatus, config):
    """pytest hook: auto-upload test results after test run."""
    # Read config
    url = _get_cfg(config, "url", "http://localhost:8087")
    token = _get_cfg(config, "token", "")
    project_id = _get_cfg(config, "project_id", "")

    if not token:
        terminalreporter.write_line(
            "[ketest] ⚠ Skipped: KETEST_TOKEN not set (pytest.ini or env)"
        )
        return
    if not project_id:
        terminalreporter.write_line(
            "[ketest] ⚠ Skipped: KETEST_PROJECT_ID not set"
        )
        return

    # Gather stats
    stats = terminalreporter.stats
    if not stats:
        terminalreporter.write_line("[ketest] ⚠ No test results to upload")
        return

    # Build XML
    xml_str = _build_xml(stats)
    xml_bytes = xml_str.encode("utf-8")

    # Upload
    terminalreporter.write_line("[ketest] 📤 Uploading report to KeTest...")
    resp = _upload_report(url, token, project_id, xml_bytes)

    # Log result (truncate if too long)
    msg = resp[:200] if len(resp) > 200 else resp
    terminalreporter.write_line(f"[ketest] ✅ {msg}")
