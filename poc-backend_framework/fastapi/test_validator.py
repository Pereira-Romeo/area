import json, pathlib, pytest
from validator import validate
S = pathlib.Path(__file__).parent / "../shared"
CAT = json.loads((S / "catalogue.json").read_text())
FIX = json.loads((S / "fixtures.json").read_text())

@pytest.mark.parametrize("f", FIX, ids=[f["name"] for f in FIX])
def test_fixture(f):
    assert (validate(f["wf"], CAT) == []) == f["valid"]
