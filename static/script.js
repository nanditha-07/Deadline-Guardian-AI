document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('guardian-form');
    const submitBtn = document.getElementById('submit-btn');
    const btnLoader = document.getElementById('btn-loader');
    const btnText = document.getElementById('btn-text');
    const dashboardOutput = document.getElementById('dashboard-output');
    
    // Core Layout Targets
    const linearScoreBar = document.getElementById('linear-score-bar');
    const badgeStatus = document.getElementById('badge-status');
    const radialIndicator = document.getElementById('radial-score-indicator');

    // Internal Global State Engine for Live Checklist Recalculations
    let sessionMetrics = {
        baseCompletion: 0,
        baseScore: 0,
        daysLeft: 0,
        hoursRemaining: 0,
        difficultyWeight: 2
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Premium Workspace Transition Loading State
        submitBtn.disabled = true;
        btnLoader.classList.remove('hidden');
        btnText.textContent = 'Guardian is analyzing...';

        const payload = {
            task_name: document.getElementById('task_name').value.trim(),
            deadline: document.getElementById('deadline').value,
            hours_remaining: parseInt(document.getElementById('hours_remaining').value, 10) || 0,
            difficulty: document.getElementById('difficulty').value,
            progress: document.getElementById('progress').value
        };

        try {
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!data.success) {
                alert(`System Error: ${data.error}`);
                return;
            }

            // Sync structural parameters to local memory engine
            sessionMetrics.baseCompletion = data.metrics.completion_percentage;
            sessionMetrics.baseScore = data.metrics.guardian_score;
            sessionMetrics.daysLeft = data.metrics.days_left;
            sessionMetrics.hoursRemaining = payload.hours_remaining;
            
            const diffMap = { "Easy": 1, "Medium": 2, "High": 3 };
            sessionMetrics.difficultyWeight = diffMap[payload.difficulty] || 2;

            // Reveal Dashboard Grid Core
            dashboardOutput.classList.remove('hidden');
            
            // Execute Layout Rendering Runs
            renderWorkspaceMetrics(data.metrics);
            renderAIWorkspaceData(data.ai_analysis, data.metrics);
            
            dashboardOutput.scrollIntoView({ behavior: 'smooth', block: 'start' });

        } catch (error) {
            console.error('Network Transport Fault:', error);
            alert('A network connection failure occurred. Verify backend operational instance.');
        } finally {
            resetFormButton();
        }
    });

    function resetFormButton() {
        submitBtn.disabled = false;
        btnLoader.classList.add('hidden');
        btnText.textContent = 'Analyze Parameters';
    }

    function renderWorkspaceMetrics(metrics) {
        document.getElementById('val-days-left').textContent = metrics.days_left;
        document.getElementById('val-hours-left').textContent = metrics.hours_left;
        document.getElementById('val-daily-hours').textContent = metrics.daily_hours_req;
        document.getElementById('val-completion-percentage').textContent = `${metrics.completion_percentage}%`;
        
        // Sync static layout date
        const targetDate = new Date(document.getElementById('deadline').value);
        document.getElementById('val-est-finish').textContent = isNaN(targetDate) ? '-' : targetDate.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});

        linearScoreBar.style.width = `${metrics.completion_percentage}%`;
        updateStatusBadge(metrics.status);
        updateRadialScoreRing(metrics.guardian_score);
    }

    function updateStatusBadge(status) {
        badgeStatus.textContent = status;
        badgeStatus.className = 'status-indicator-badge'; // Standard baseline override
        
        const styleMap = {
            'Excellent': 'status-excellent',
            'Good': 'status-good',
            'Needs Attention': 'status-attention',
            'Critical': 'status-critical'
        };
        badgeStatus.classList.add(styleMap[status] || 'status-good');
    }

    function updateRadialScoreRing(score) {
        document.getElementById('val-guardian-score').textContent = score;
        
        // Precise SVG Ring Dashboard Circle Math Constants
        const circumference = 264; 
        const offset = circumference - (score / 100) * circumference;
        radialIndicator.style.strokeDashoffset = offset;

        // Smart dynamic evaluative subtitles matching colorways
        const labelTarget = document.getElementById('val-guardian-label');
        if (score >= 85) { labelTarget.textContent = 'Excellent'; labelTarget.style.color = 'var(--status-excellent)'; }
        else if (score >= 70) { labelTarget.textContent = 'Good'; labelTarget.style.color = 'var(--status-good)'; }
        else if (score >= 50) { labelTarget.textContent = 'Pacing Backlog'; labelTarget.style.color = 'var(--status-attention)'; }
        else { labelTarget.textContent = 'At Severe Risk'; labelTarget.style.color = 'var(--status-critical)'; }
    }

    function renderAIWorkspaceData(ai, metrics) {
        document.getElementById('ai-priority').textContent = ai.priority;
        document.getElementById('ai-today-goal').textContent = ai.today_goal;
        document.getElementById('ai-tomorrow-goal').textContent = ai.tomorrow_goal;
        document.getElementById('ai-productivity-tip').textContent = ai.productivity_tip;
        document.getElementById('ai-motivation').textContent = ai.motivation;

        // Context Alert Handling
        const alertBox = document.getElementById('guardian-alert-box');
        if (ai.guardian_alert && ai.guardian_alert.trim() !== "") {
            document.getElementById('ai-guardian-alert').textContent = ai.guardian_alert;
            alertBox.classList.remove('hidden');
        } else {
            alertBox.classList.add('hidden');
        }

        // Render Collection Elements
        buildSmartTimeline(ai.study_plan);
        buildActionChecklist(ai.checklist);
    }

    function buildSmartTimeline(studyPlanArray) {
        const container = document.getElementById('timeline-container');
        container.innerHTML = '';

        if (!studyPlanArray || studyPlanArray.length === 0) {
            container.innerHTML = '<p class="clean-paragraph-text">No active workload blocks allocated for this run.</p>';
            return;
        }

        studyPlanArray.forEach(block => {
            const row = document.createElement('div');
            row.className = 'timeline-row-item';
            row.innerHTML = `
                <span class="timeline-task-label">${block.title}</span>
                <span class="timeline-time-stamp">${block.duration}</span>
            `;
            container.appendChild(row);
        });
    }

    function buildActionChecklist(checklistArray) {
        const container = document.getElementById('checklist-container');
        container.innerHTML = '';

        if (!checklistArray || checklistArray.length === 0) {
            container.innerHTML = '<p class="clean-paragraph-text">No contextual execution items returned.</p>';
            return;
        }

        checklistArray.forEach((taskText, index) => {
            const wrapper = document.createElement('label');
            wrapper.className = 'checklist-row-node';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.dataset.index = index;

            const span = document.createElement('span');
            span.textContent = taskText;

            wrapper.appendChild(checkbox);
            wrapper.appendChild(span);
            container.appendChild(wrapper);

            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    wrapper.classList.add('checked');
                } else {
                    wrapper.classList.remove('checked');
                }
                evaluateLiveWorkspaceState();
            });
        });

        // Initialize state view metrics line
        evaluateLiveWorkspaceState();
    }

    function evaluateLiveWorkspaceState() {
        const checkboxes = document.querySelectorAll('#checklist-container input[type="checkbox"]');
        const total = checkboxes.length;
        const checked = Array.from(checkboxes).filter(c => c.checked).length;
        const subPercentage = total > 0 ? (checked / total) : 0;
        
        // Render Footer Metrics
        document.getElementById('checklist-completion-ratio').textContent = `${checked}/${total} (${Math.round(subPercentage * 100)}%)`;

        // Compute Live Linear Scaling Factor Transformations
        // Blend baseline completion progress with current checked items fractional increments
        const remainingSpan = 100 - sessionMetrics.baseCompletion;
        const calculatedLiveProgress = Math.round(sessionMetrics.baseCompletion + (subPercentage * remainingSpan));
        
        document.getElementById('val-completion-percentage').textContent = `${calculatedLiveProgress}%`;
        linearScoreBar.style.width = `${calculatedLiveProgress}%`;

        // Interactive Live Guardian Score Interpolation Matrix
        let liveScore = sessionMetrics.baseScore + Math.round(subPercentage * 12);
        if (calculatedLiveProgress === 100) liveScore = 100;
        liveScore = Math.max(Math.min(liveScore, 100), 5);
        
        updateRadialScoreRing(liveScore);

        // Adjust smart status based on interactive completion pacing changes
        const effectiveDays = Math.max(sessionMetrics.daysLeft, 1);
        const liveHoursRemaining = Math.max(sessionMetrics.hoursRemaining * (1 - subPercentage), 0);
        const liveDailyPacing = liveHoursRemaining / effectiveDays;

        let liveStatus = "Excellent";
        if (liveDailyPacing > 6 || sessionMetrics.daysLeft <= 1) liveStatus = "Critical";
        else if (liveDailyPacing > 3.5 || sessionMetrics.daysLeft <= 3) liveStatus = "Needs Attention";
        else if (liveDailyPacing > 1.5) liveStatus = "Good";

        updateStatusBadge(liveStatus);
    }
});