import pytest

from benchbench.blind_review import render, validate_return
from benchbench.people import blind_sample


def test_round_two_return():
    packet = blind_sample()
    assert '/*PACKET*/' not in render()
    with pytest.raises(ValueError, match="Missing decision"):
        validate_return(packet)
    for row in packet["rows"]:
        row.update(person="unsure", evidence=["test reference"])
    assert validate_return(packet)["unsure_count"] == 40
    packet["rows"][0]["evidence"] = ["  "]
    with pytest.raises(ValueError, match="Missing source"):
        validate_return(packet)
    packet["rows"][0] = packet["rows"][1]
    with pytest.raises(ValueError, match="Changed check"):
        validate_return(packet)
