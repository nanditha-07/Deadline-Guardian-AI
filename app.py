import os
import json
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import APIError

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "deadline_guardian_secure_fallback_key")

try:
    client = genai.Client()
except Exception as e:
    print(f"Warning: Gemini Client initialization failed. Error: {e}")
    client = None

def calculate_guardian_metrics(deadline_str, hours_remaining, difficulty, progress):
    """
    Calculates operational workflow metrics and baseline guardian scores deterministically.
    """
    try:
        deadline_date = datetime.strptime(deadline_str, "%Y-%m-%d").date()
        today = datetime.now().date()
        days_left = (deadline_date - today).days
    except (ValueError, TypeError):
        days_left = 0

    effective_days = max(days_left, 1)
    
    try:
        hours_rem = float(hours_remaining)
    except (ValueError, TypeError):
        hours_rem = 0.0

    daily_hours_req = round(hours_rem / effective_days, 1)

    # Clean progress percentage mappings
    progress_map = {
        "Not Started": 0,
        "Started": 25,
        "Half Done": 50,
        "Almost Finished": 75,
        "Completed": 100
    }
    completion_percentage = progress_map.get(progress, 0)

    # Map difficulty weights for score adjustments
    difficulty_map = {"Low": 1, "Medium": 2, "High": 3}
    diff_weight = difficulty_map.get(difficulty, 2)

    # Deterministic baseline calculation for Guardian Score out of 100
    # Formula factors in: completion vs workload stress over time window
    if completion_percentage == 100:
        guardian_score = 100
    else:
        # Base starts at progress component
        progress_component = completion_percentage * 0.4
        
        # Urgency penalty based on required hours per day vs available time frame
        workload_penalty = min(daily_hours_req * 8, 40) 
        if effective_days <= 2:
            workload_penalty += 15

        base_score = 90 + progress_component - workload_penalty - (diff_weight * 3)
        guardian_score = max(min(round(base_score), 100), 5)

    # Modernized workflow status logic matching user metrics
    if daily_hours_req > 6 or days_left <= 1:
        status = "Critical"
    elif daily_hours_req > 3.5 or days_left <= 3:
        status = "Needs Attention"
    elif daily_hours_req > 1.5:
        status = "Good"
    else:
        status = "Excellent"

    hours_left = max(days_left * 24, 0)

    return {
        "days_left": max(days_left, 0),
        "hours_left": hours_left,
        "daily_hours_req": daily_hours_req,
        "completion_percentage": completion_percentage,
        "guardian_score": guardian_score,
        "status": status
    }

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/analyze", methods=["POST"])
def analyze_deadline():
    if not client:
        return jsonify({"success": False, "error": "Gemini API Client configuration missing."}), 500

    data = request.get_json() or {}
    task_name = data.get("task_name", "").strip()
    deadline = data.get("deadline", "").strip()
    hours_remaining = data.get("hours_remaining", 0)
    difficulty = data.get("difficulty", "Medium")
    progress = data.get("progress", "Not Started")

    if not task_name or not deadline:
        return jsonify({"success": False, "error": "Missing task name or deadline parameters."}), 400

    metrics = calculate_guardian_metrics(deadline, hours_remaining, difficulty, progress)

    # Corrected schema structure to map exactly to the new application requirements
    response_schema = {
        "type": "OBJECT",
        "properties": {
            "priority": {"type": "STRING", "description": "Exactly 1 or 2 high-impact sentences detailing urgency and context."},
            "study_plan": {
                "type": "ARRAY",
                "items": {
                    "type": "OBJECT",
                    "properties": {
                        "title": {"type": "STRING", "description": "Short operational task block title, e.g., Backend API"},
                        "duration": {"type": "STRING", "description": "Human readable effort duration, e.g., 2 hours"}
                    },
                    "required": ["title", "duration"]
                },
                "description": "Chronological execution block steps for the project timeline."
            },
            "checklist": {
                "type": "ARRAY",
                "items": {"type": "STRING"},
                "description": "Maximum 6 distinct, concrete tasks to complete."
            },
            "today_goal": {"type": "STRING"},
            "tomorrow_goal": {"type": "STRING"},
            "guardian_alert": {"type": "STRING", "description": "A focused cautionary observation regarding project bottlenecks."},
            "productivity_tip": {"type": "STRING", "description": "High utility actionable workspace tip."},
            "motivation": {"type": "STRING", "description": "Exactly one direct, punchy motivational sentence."}
        },
        "required": ["priority", "study_plan", "checklist", "today_goal", "tomorrow_goal", "guardian_alert", "productivity_tip", "motivation"]
    }

    prompt = f"""
    You are an elite productivity planner integrated into a high-performance workspace app (similar to Linear or Notion).
    Analyze this project track and return a strict, minimal execution layout.

    Context:
    - Task: {task_name}
    - Effort Required: {hours_remaining} hours remaining
    - Time window: {metrics['days_left']} days left
    - Calculated pacing: {metrics['daily_hours_req']} hours/day
    - Baseline baseline: {progress} ({metrics['completion_percentage']}% complete)
    - Calculated Baseline Guardian Score: {metrics['guardian_score']}/100
    - Calculated Performance Status: {metrics['status']}
    - Complexity layer: {difficulty}

    Do not include any chat filler, markdown decorations, or backticks outside raw JSON output.
    """

    try:
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.15,
                response_mime_type="application/json",
                response_schema=response_schema
            )
        )
        
        ai_data = json.loads(response.text)
        
        return jsonify({
            "success": True,
            "metrics": metrics,
            "ai_analysis": ai_data
        })

    except APIError as ae:
        return jsonify({"success": False, "error": f"API Fault: {ae.message}"}), 502
    except json.JSONDecodeError:
        return jsonify({"success": False, "error": "AI failed to maintain structured telemetry format."}), 502
    except Exception as e:
        return jsonify({"success": False, "error": f"System runtime error: {str(e)}"}), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)