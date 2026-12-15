"""llm_agent/ - Part A (PEAS) + Part D (LLM dispatcher, Lab 2/3)

  peas.py               PEAS description, environment classification and agent type for YOUR instance and twists.
  langgraph_agent.py    THE LLM AGENT IN ONE FILE: state -> nodes -> prompt -> tools (Pydantic, bound into the prompt) -> LangGraph flow.
  validator.py          Validation layer: checks every LLM-generated call against the instance BEFORE it runs (the "validate" node uses it).
  llm_client.py         Talks to a real LLM over HTTPS: providers (Gemini, Grok, Groq, OpenRouter ...), API key, model list, test connection.
  simulated_llm.py      Offline fake LLM with a seeded error model (only for tests / OEL_LLM=mock).
  benchmark_requests.py The 20 natural-language dispatcher requests of increasing difficulty.
  evaluation.py         Evaluation: direct planner vs LLM agent (without / with validation), success judge and incident classes.
"""
from .peas import TWIST_TEXT, enabled_twists, peas, environment_classification, AGENT_TYPE
from .langgraph_agent import (TERRAIN_NAMES, ALGOS, TWISTS, TOOLS, TOOL_MODELS, Context, _constraints, stops_idx, tool_plan_route, ALGOS_MAP, tool_simulate,
                              tool_fuel_check, tool_twist_check, run_tool, AgentState, build_graph, run_request, system_prompt, user_message, tool_list_text)
from .validator import COVERAGE, validate_call, parse_request
from .benchmark_requests import REQUESTS
from .llm_client import PROVIDERS, LLMError, resolve_config, public_config, _LAST_CALL, _http_json, _headers, chat_text, list_models, test_connection, HTTPChatLLM, get_llm
from .simulated_llm import SimulatedLLM
from .evaluation import direct_planner, judge, incs_in, classify_incidents, evaluate_dispatcher
