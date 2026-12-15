"""API package. The backend folder goes on sys.path so `data`, `map` and `algorithms` import from any working directory."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
