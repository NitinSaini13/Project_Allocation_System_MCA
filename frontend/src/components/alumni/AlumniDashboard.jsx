import React from "react";
import "./AlumniDashboard.css";

function AlumniDashboard() {
  const stats = [
    { title: "Total Alumni", value: "1,250", icon: "👥", color: "blue" },
    { title: "Active Alumni", value: "986", icon: "🤝", color: "green" },
    { title: "Upcoming Events", value: "08", icon: "📅", color: "purple" },
    { title: "Pending Invitations", value: "124", icon: "✉️", color: "orange" },
  ];

  const events = [
    { name: "Annual Alumni Meet 2026", date: "December 12, 2026", type: "Reunion" },
    { name: "Career Guidance Webinar", date: "December 18, 2026", type: "Webinar" },
    { name: "Industry Networking Session", date: "December 24, 2026", type: "Networking" },
  ];

  const activities = [
    { text: "New alumni registration received", time: "10 minutes ago" },
    { text: "Invitation accepted for Alumni Meet", time: "1 hour ago" },
    { text: "New networking event scheduled", time: "Yesterday" },
    { text: "15 alumni joined the directory", time: "2 days ago" },
  ];

  return (
    <div className="alumni-dashboard">
      <header className="alumni-header">
        <div>
          <p className="alumni-subtitle">ALUMNI MANAGEMENT</p>
          <h1>Alumni Engagement & Invitations</h1>
          <p className="alumni-description">
            Build connections, strengthen relationships and bring alumni together.
          </p>
        </div>

        <button className="alumni-primary-btn">
          + Create Event
        </button>
      </header>

      <section className="alumni-stats">
        {stats.map((item, index) => (
          <div className="alumni-stat-card" key={index}>
            <div className={`alumni-stat-icon ${item.color}`}>
              {item.icon}
            </div>
            <div>
              <p>{item.title}</p>
              <h2>{item.value}</h2>
            </div>
          </div>
        ))}
      </section>

      <section className="alumni-main-grid">
        <div className="alumni-panel">
          <div className="alumni-panel-heading">
            <div>
              <h2>Upcoming Events</h2>
              <p>Stay connected with upcoming alumni activities.</p>
            </div>
            <button className="alumni-text-btn">View All</button>
          </div>

          {events.map((event, index) => (
            <div className="alumni-event" key={index}>
              <div className="alumni-event-date">
                <span>{event.date.split(" ")[0].slice(0, 3)}</span>
                <strong>{event.date.split(" ")[1].replace(",", "")}</strong>
              </div>

              <div className="alumni-event-info">
                <h3>{event.name}</h3>
                <p>{event.date}</p>
              </div>

              <span className="alumni-event-type">{event.type}</span>
            </div>
          ))}
        </div>

        <div className="alumni-panel">
          <div className="alumni-panel-heading">
            <div>
              <h2>Quick Actions</h2>
              <p>Manage your alumni activities.</p>
            </div>
          </div>

          <div className="alumni-actions">
            <button>👥 &nbsp; Manage Alumni Directory</button>
            <button>📝 &nbsp; Register New Alumni</button>
            <button>📅 &nbsp; Create Alumni Event</button>
            <button>✉️ &nbsp; Manage Invitations</button>
            <button>🤝 &nbsp; View RSVP Responses</button>
          </div>
        </div>
      </section>

      <section className="alumni-panel alumni-activity-panel">
        <div className="alumni-panel-heading">
          <div>
            <h2>Recent Activities</h2>
            <p>Latest updates from your alumni community.</p>
          </div>
        </div>

        {activities.map((activity, index) => (
          <div className="alumni-activity" key={index}>
            <span className="alumni-activity-dot"></span>
            <p>{activity.text}</p>
            <span>{activity.time}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

export default AlumniDashboard;