"""Excel Test Case Generator - adapted from the user's skill template."""

from pathlib import Path
from typing import Optional

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


class ExcelTestCaseGenerator:
    """Generate formatted Excel files for test cases."""

    HEADERS = ["用例编号", "用例名称", "测试类型", "前置条件", "测试步骤", "预期结果", "优先级", "执行结果"]
    # Simplified headers for import/export symmetry (used when AI-specific fields are unavailable)
    SIMPLE_HEADERS = ["用例名称", "前置条件", "测试步骤", "预期结果"]
    COLUMN_WIDTHS = [12, 30, 12, 25, 40, 30, 10, 12]

    HEADER_FILL = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    HEADER_FONT = Font(bold=True, color="FFFFFF", size=11)
    THIN_BORDER = Border(
        left=Side(style="thin"), right=Side(style="thin"),
        top=Side(style="thin"), bottom=Side(style="thin"),
    )

    EXPORT_DIR = Path("/app/exports")

    def __init__(self):
        self.wb: Optional[Workbook] = None
        self.sheet = None

    def _setup(self, sheet_name: str = "测试用例"):
        self.wb = Workbook()
        self.sheet = self.wb.active
        self.sheet.title = sheet_name

        for ci, header in enumerate(self.HEADERS, 1):
            cell = self.sheet.cell(row=1, column=ci)
            cell.value = header
            cell.font = self.HEADER_FONT
            cell.fill = self.HEADER_FILL
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = self.THIN_BORDER

        for ci, width in enumerate(self.COLUMN_WIDTHS, 1):
            self.sheet.column_dimensions[get_column_letter(ci)].width = width

        self.sheet.freeze_panes = "A2"

    def _gen_id(self, idx: int) -> str:
        return f"TC-{idx:03d}"

    def generate(self, test_cases: list[dict], feature: str = "测试用例") -> str:
        """Generate Excel and return the file path."""
        self._setup(feature[:31])  # sheet name max 31 chars

        for i, tc in enumerate(test_cases, 1):
            row = i + 1
            data = [
                self._gen_id(i),
                tc.get("name", ""),
                tc.get("test_type", "功能测试"),
                tc.get("preconditions", ""),
                tc.get("steps", ""),
                tc.get("expected_result", ""),
                tc.get("priority", "P1"),
                "",
            ]
            for ci, val in enumerate(data, 1):
                cell = self.sheet.cell(row=row, column=ci)
                cell.value = val
                cell.border = self.THIN_BORDER
                cell.alignment = Alignment(vertical="top", wrap_text=True)

        self.EXPORT_DIR.mkdir(parents=True, exist_ok=True)
        out_path = self.EXPORT_DIR / f"{feature}_test_cases.xlsx"
        self.wb.save(str(out_path))
        return str(out_path)

    # ── Import / Export helpers ──

    @staticmethod
    def _parse_rows(rows: list) -> list[dict]:
        """Parse worksheet rows into test case dicts."""
        if not rows:
            return []
        first = rows[0]
        num_cols = len(first) if first else 0
        results = []
        for row in rows:
            if not row or all(c is None for c in row):
                continue
            vals = [str(c).strip() if c is not None else "" for c in row]

            if num_cols >= 4:
                name = vals[1] if num_cols >= 2 else ""
                preconditions = vals[3] if num_cols >= 4 else ""
                steps = vals[4] if num_cols >= 5 else ""
                expected = vals[5] if num_cols >= 6 else ""
                test_type = vals[2] if num_cols >= 3 else ""
                priority = vals[6] if num_cols >= 7 else "P1"
            else:
                name = vals[0] if num_cols >= 1 else ""
                preconditions = steps = expected = test_type = ""
                priority = "P1"

            if not name:
                continue
            results.append({
                "name": name, "test_type": test_type,
                "preconditions": preconditions, "steps": steps,
                "expected_result": expected, "priority": priority,
            })
        return results

    @staticmethod
    def read_excel(file_path: str | Path) -> list[dict]:
        """Parse ALL sheets of an Excel file and return a combined list of test case dicts.

        Supports both the full 8-column export format and the simplified 4-column format.
        Returns dicts with keys: name, test_type, preconditions, steps, expected_result, priority.
        """
        wb = load_workbook(file_path, data_only=True)
        all_results = []

        for ws in wb.worksheets:
            rows = list(ws.iter_rows(min_row=2, values_only=True))
            sheet_results = ExcelTestCaseGenerator._parse_rows(rows)
            all_results.extend(sheet_results)

        return all_results

    @staticmethod
    def export_test_cases(
        test_cases: list,
        file_path: str | Path,
        feature: str = "测试用例",
    ) -> str:
        """Export TestCase model objects to a simplified Excel file.

        ``test_cases`` items must have .title, .steps, .expected_result, .description, .status attributes.
        """
        wb = Workbook()
        ws = wb.active
        ws.title = feature[:31]

        # Header row
        headers = ["用例编号", "用例名称", "测试步骤", "预期结果", "前置条件", "状态"]
        header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)
        thin_border = Border(
            left=Side(style="thin"), right=Side(style="thin"),
            top=Side(style="thin"), bottom=Side(style="thin"),
        )

        for ci, h in enumerate(headers, 1):
            cell = ws.cell(row=1, column=ci, value=h)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border

        widths = [12, 30, 40, 30, 25, 10]
        for ci, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(ci)].width = w

        ws.freeze_panes = "A2"

        status_map = {
            "draft": "草稿",
            "active": "启用",
            "archived": "归档",
        }

        for i, tc in enumerate(test_cases, 1):
            row_data = [
                f"TC-{i:03d}",
                tc.title,
                tc.steps,
                tc.expected_result,
                tc.description,
                status_map.get(tc.status, tc.status),
            ]
            for ci, val in enumerate(row_data, 1):
                cell = ws.cell(row=i + 1, column=ci, value=val)
                cell.border = thin_border
                cell.alignment = Alignment(vertical="top", wrap_text=True)

        wb.save(str(file_path))
        return str(file_path)
