import asyncio
import shutil
import sys
import tempfile
from pathlib import Path

EXECUTION_TIMEOUT_SECONDS = 30


async def run_test_script(script_content: str, run_id: int) -> dict:
    """Run a pytest script and return structured results."""
    script_dir = Path(tempfile.mkdtemp(prefix=f"ketest_run_{run_id}_"))
    script_path = script_dir / f"test_run_{run_id}.py"
    script_path.write_text(script_content, encoding="utf-8")

    try:
        proc = await asyncio.create_subprocess_exec(
            sys.executable, "-m", "pytest", str(script_path), "-v",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )

        lines: list[str] = []
        try:
            while True:
                line = await asyncio.wait_for(
                    proc.stdout.readline(),
                    timeout=EXECUTION_TIMEOUT_SECONDS,
                )
                if not line:
                    break
                lines.append(line.decode(errors="replace").rstrip("\n"))

            await asyncio.wait_for(proc.wait(), timeout=EXECUTION_TIMEOUT_SECONDS)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()
            return {
                "passed": 0,
                "failed": 0,
                "errors": 1,
                "total": 1,
                "output": f"Execution timed out after {EXECUTION_TIMEOUT_SECONDS} seconds",
                "returncode": -1,
            }

        output = "\n".join(lines)

        passed = sum(1 for l in lines if " PASSED" in l)
        failed = sum(1 for l in lines if " FAILED" in l)
        errors = sum(1 for l in lines if " ERROR" in l)

        return {
            "passed": passed,
            "failed": failed,
            "errors": errors,
            "total": passed + failed + errors,
            "output": output,
            "returncode": proc.returncode,
        }
    except Exception as e:
        return {
            "passed": 0,
            "failed": 0,
            "errors": 1,
            "total": 1,
            "output": f"Execution error: {e}",
            "returncode": -1,
        }
    finally:
        shutil.rmtree(script_dir, ignore_errors=True)
