import json

from app.routers.test_reports import _parse_junit_xml, _parse_pytest_json


def test_parse_junit_xml_counts_outcomes_and_details():
    content = """<?xml version="1.0"?>
    <testsuite name="pytest" tests="3" failures="1" errors="0" skipped="1" time="1.2">
      <testcase classname="tests.test_demo" name="test_pass" time="0.1" />
      <testcase classname="tests.test_demo" name="test_fail" time="0.2">
        <failure message="assert 1 == 2">AssertionError</failure>
      </testcase>
      <testcase classname="tests.test_demo" name="test_skip" time="0.0">
        <skipped />
      </testcase>
    </testsuite>
    """

    parsed = _parse_junit_xml(content)

    assert parsed["total"] == 3
    assert parsed["passed"] == 1
    assert parsed["failed"] == 1
    assert parsed["skipped"] == 1
    assert parsed["details"][1]["result"] == "failed"


def test_parse_pytest_json_counts_outcomes():
    content = json.dumps({
        "created": "2026-05-02",
        "duration": 2.5,
        "tests": [
            {"node_id": "test_demo.py::test_pass", "outcome": "passed", "duration": 0.1},
            {"node_id": "test_demo.py::test_fail", "outcome": "failed", "longrepr": "boom"},
        ],
    })

    parsed = _parse_pytest_json(content)

    assert parsed["total"] == 2
    assert parsed["passed"] == 1
    assert parsed["failed"] == 1
    assert parsed["details"][1]["message"] == "boom"
