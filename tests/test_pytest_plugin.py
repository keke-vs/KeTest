from types import SimpleNamespace

from ketest_pytest.plugin import _build_xml, _get_cfg


class DummyConfig:
    def __init__(self, values):
        self.values = values

    def getini(self, key):
        return self.values.get(key, "")


def test_get_cfg_prefers_environment(monkeypatch):
    monkeypatch.setenv("KETEST_URL", "http://env.example")

    assert _get_cfg(DummyConfig({"ketest_url": "http://ini.example"}), "url") == "http://env.example"


def test_build_xml_serializes_terminal_stats():
    stats = {
        "passed": [SimpleNamespace(node_id="tests/test_demo.py::test_pass", duration=0.1)],
        "failed": [
            SimpleNamespace(
                node_id="tests/test_demo.py::test_fail",
                duration=0.2,
                longrepr="AssertionError: expected failure",
            )
        ],
    }

    xml = _build_xml(stats)

    assert 'tests="2"' in xml
    assert 'failures="1"' in xml
    assert "tests/test_demo.py::test_fail" in xml
