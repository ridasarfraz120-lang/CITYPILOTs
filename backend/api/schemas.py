"""api/schemas.py - Request bodies of the API (Pydantic).
"""
from pydantic import BaseModel


class MemberIn(BaseModel):
    name: str
    cms: str


class GroupReq(BaseModel):
    members: list[MemberIn]
    regenerate: bool = True          # rebuild the generated city from the new CMS IDs
    save_city: bool = True           # also write data/instance_city.pkl (False = keep the new city in memory only)
    persist: bool = True             # write backend/data/group.json (on Railway use the OEL_GROUP variable instead)
    size: int = 24
    stops: int = 5


class InstanceUse(BaseModel):
    which: str = "city"          # "city" | "official"


class GenerateReq(BaseModel):
    names: list[str] = []
    ids: list[str] = []
    size: int = 24
    stops: int = 5
    blk: int = 5
    water: float = 0.2
    density: float = 0.7
    seed: int | None = None


class PlanReq(BaseModel):
    algorithm: str = "astar"
    heuristic: str = "ours"
    twists: list[str] = []
    start: list[int] | None = None
    delivered: list[list[int]] = []
    fuel: int | None = None
    tick: int | None = None
    avoid_terrain: list[str] = []
    order: list[int] = []
    explore: bool = False
    extra_blocked: list[list[int]] = []          # e.g. the cell a blocker rival stands on


class GameReq(BaseModel):
    depth: int = 4
    games: int = 30
    slip: float | None = None
    weights: dict | None = None


class PlayReq(BaseModel):
    slip: float = 0.2
    agent_depth: int = 3
    rival_depth: int | None = None
    seed: int = 1
    use_alphabeta: bool = True
    max_turns: int = 30
    weights: dict | None = None


class LLMConfig(BaseModel):
    provider: str | None = None
    api_key: str | None = None        # lives only in this request (never written to disk or logs)
    model: str | None = None
    base_url: str | None = None
    temperature: float = 0
    rpm: int | None = None


class DispatchReq(BaseModel):
    request: str
    validation: bool = True
    level: int = 3
    seed: int | None = None
    llm: LLMConfig | None = None


class PaintReq(BaseModel):
    cells: list[list[int]]       # [row, col, style_type]  (0 road,2 grass,3 sand,4 mud,5 water,6 house,7 ford)


class MoveReq(BaseModel):
    kind: str                    # "start" | "stop"
    index: int = 0
    cell: list[int]


class MCReq(BaseModel):
    runs: int = 20
    slips: list[float] = [0.2]
    algorithm: str = "astar"
    heuristic: str = "ours"
    twists: list[str] = []
    avoid_terrain: list[str] = []
    order: list[int] = []
    seed: int = 1


class SweepReq(BaseModel):
    games: int = 20
    slips: list[float] = [0, .1, .2, .3, .4, .5]
    agent_depth: int = 3
    weights: dict | None = None


class TuneReq(BaseModel):
    slip: float = 0.4
    games: int = 8


class EvalReq(BaseModel):
    repeats: int = 3


class RestoreReq(BaseModel):
    style: list[list[int]]
    start: list[int]
    stops: list[list[int]]


class MemReq(BaseModel):
    limit: int | None = None


class ScnReq(BaseModel):
    n: int = 10
    size: int = 14


class JobReq(BaseModel):
    llm: LLMConfig | None = None
    repeats: int = 1
