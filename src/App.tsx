import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import "./style.css";

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
} from "chart.js";

import {
  Pie,
  Bar,
  Line,
} from "react-chartjs-2";

/* ============================================================
   Register Chart.js components
============================================================ */

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement
);

/* ============================================================
   Types
============================================================ */

type MessageType =
  | "text"
  | "chart"
  | "image"
  | "table";

type ChartType =
  | "pie"
  | "bar"
  | "line";

type ChartData = {
  type: ChartType;
  label?: string;
  labels: string[];
  data: number[];
};

type TableData = {
  columns: string[];
  rows: string[][];
};

type Message = {
  id: number;
  role: "user" | "assistant";
  type: MessageType;
  text?: string;
  chart?: ChartData;
  table?: TableData;
};

/* ============================================================
   App
============================================================ */

function App() {

  const [message, setMessage] =
    useState<string>("");

  const [messages, setMessages] =
    useState<Message[]>([]);

  const [loading, setLoading] =
    useState<boolean>(false);

  const messagesEndRef =
    useRef<HTMLDivElement>(null);

  const inputRef =
    useRef<HTMLInputElement>(null);

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  /* ==========================================================
     Auto scroll
  ========================================================== */

  useEffect(() => {

    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });

  }, [messages, loading]);

  /* ==========================================================
     Validate chart data
  ========================================================== */

  const isValidChartData = (
    value: unknown
  ): value is ChartData => {

    if (
      !value ||
      typeof value !== "object"
    ) {
      return false;
    }

    const chart =
      value as Partial<ChartData>;

    if (
      chart.type !== "pie" &&
      chart.type !== "bar" &&
      chart.type !== "line"
    ) {
      return false;
    }

    if (
      !Array.isArray(chart.labels) ||
      !Array.isArray(chart.data)
    ) {
      return false;
    }

    if (
      chart.labels.length === 0 ||
      chart.data.length === 0
    ) {
      return false;
    }

    if (
      chart.labels.length !==
      chart.data.length
    ) {
      return false;
    }

    if (
      !chart.labels.every(
        (item) =>
          typeof item === "string"
      )
    ) {
      return false;
    }

    if (
      !chart.data.every(
        (item) =>
          typeof item === "number" &&
          Number.isFinite(item)
      )
    ) {
      return false;
    }

    return true;
  };

  /* ==========================================================
     Parse chart response
  ========================================================== */

  const parseChartData = (
    chartValue: unknown
  ): ChartData | null => {

    try {

      let parsed: unknown =
        chartValue;

      if (
        typeof parsed === "string"
      ) {

        let cleaned =
          parsed.trim();

        /* -----------------------------------------------
           Remove markdown code fences
        ----------------------------------------------- */

        cleaned =
          cleaned.replace(
            /^```json\s*/i,
            ""
          );

        cleaned =
          cleaned.replace(
            /^```\s*/i,
            ""
          );

        cleaned =
          cleaned.replace(
            /\s*```$/i,
            ""
          );

        cleaned =
          cleaned.trim();

        /* -----------------------------------------------
           Parse JSON
        ----------------------------------------------- */

        parsed =
          JSON.parse(cleaned);
      }

      if (
        isValidChartData(parsed)
      ) {

        return parsed;

      }

      console.error(
        "Invalid chart data:",
        parsed
      );

      return null;

    }
    catch (error) {

      console.error(
        "Chart JSON parsing failed:",
        error
      );

      return null;
    }
  };

  /* ==========================================================
     Validate table data
  ========================================================== */

  const isValidTableData = (
    value: unknown
  ): value is TableData => {

    if (
      !value ||
      typeof value !== "object"
    ) {
      return false;
    }

    const table =
      value as Partial<TableData>;

    if (
      !Array.isArray(table.columns) ||
      !Array.isArray(table.rows)
    ) {
      return false;
    }

    if (
      table.columns.length === 0
    ) {
      return false;
    }

    /* --------------------------------------------------------
       Column names must be strings
    -------------------------------------------------------- */

    if (
      !table.columns.every(
        (column) =>
          typeof column === "string"
      )
    ) {
      return false;
    }

    /* --------------------------------------------------------
       Rows can contain strings, numbers, null or undefined.
       Backend data can come from pandas/CSV/database.
    -------------------------------------------------------- */

    if (
      !table.rows.every(
        (row) =>
          Array.isArray(row)
      )
    ) {
      return false;
    }

    return true;
  };

  /* ==========================================================
     Normalize table data
  ========================================================== */

  const normalizeTableData = (
    value: unknown
  ): TableData | null => {

    if (
      !isValidTableData(value)
    ) {
      return null;
    }

    const table =
      value as {
        columns: string[];
        rows: unknown[][];
      };

    const normalizedRows =
      table.rows.map(
        (row) =>
          table.columns.map(
            (_, index) => {

              const cell =
                row[index];

              if (
                cell === null ||
                cell === undefined
              ) {
                return "";
              }

              return String(cell);
            }
          )
      );

    return {
      columns: table.columns,
      rows: normalizedRows,
    };
  };

  /* ==========================================================
     Extract table from backend response
  ========================================================== */

  const getTableFromResponse = (
    data: any
  ): TableData | null => {

    /* --------------------------------------------------------
       Format 1:

       {
         type: "table",
         table: {
           columns: [],
           rows: []
         }
       }
    -------------------------------------------------------- */

    if (
      data?.table
    ) {

      const table =
        normalizeTableData(
          data.table
        );

      if (table) {
        return table;
      }
    }

    /* --------------------------------------------------------
       Format 2:

       {
         type: "table",
         columns: [],
         rows: []
       }
    -------------------------------------------------------- */

    if (
      Array.isArray(data?.columns) &&
      Array.isArray(data?.rows)
    ) {

      const table =
        normalizeTableData({
          columns: data.columns,
          rows: data.rows,
        });

      if (table) {
        return table;
      }
    }

    return null;
  };

  /* ==========================================================
     Add assistant message
  ========================================================== */

  const addAssistantMessage = (
    assistantMessage: Message
  ) => {

    setMessages(
      (previous) => [
        ...previous,
        assistantMessage,
      ]
    );
  };

  /* ==========================================================
     Send message
  ========================================================== */

  const sendMessage = async () => {

    const text =
      message.trim();

    if (
      !text ||
      loading
    ) {
      return;
    }

    /* ========================================================
       Add user message
    ======================================================== */

    const userMessage: Message = {

      id: Date.now(),

      role: "user",

      type: "text",

      text,
    };

    setMessages(
      (previous) => [
        ...previous,
        userMessage,
      ]
    );

    setMessage("");

    setLoading(true);

    try {

      /* ======================================================
         Call Python FastAPI backend
      ====================================================== */

      const result =
        await fetch(
          "http://127.0.0.1:8000/chat",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body: JSON.stringify({
              message: text,
            }),
          }
        );

      /* ======================================================
         HTTP error
      ====================================================== */

      if (!result.ok) {

        let errorMessage =
          `HTTP ${result.status}: ${result.statusText}`;

        try {

          const errorData =
            await result.json();

          if (
            errorData?.detail
          ) {

            errorMessage =
              typeof errorData.detail ===
              "string"
                ? errorData.detail
                : JSON.stringify(
                    errorData.detail
                  );
          }

        }
        catch {
          // Ignore JSON parsing error.
        }

        throw new Error(
          errorMessage
        );
      }

      /* ======================================================
         Read backend JSON
      ====================================================== */

      const data =
        await result.json();

      console.log(
        "Backend response:",
        data
      );

      /* ======================================================
         TEXT RESPONSE
      ====================================================== */

      if (
        data.type === "text"
      ) {

        addAssistantMessage({

          id: Date.now() + 1,

          role: "assistant",

          type: "text",

          text:
            data.response ||
            data.text ||
            "SmartBot returned an empty response.",
        });

        return;
      }

      /* ======================================================
         CHART RESPONSE
      ====================================================== */

      if (
        data.type === "chart"
      ) {

        console.log(
          "Raw chart response:",
          data.chart
        );

        const chartData =
          parseChartData(
            data.chart
          );

        if (
          chartData
        ) {

          console.log(
            "Parsed chart:",
            chartData
          );

          addAssistantMessage({

            id: Date.now() + 1,

            role: "assistant",

            type: "chart",

            chart:
              chartData,
          });

        }
        else {

          addAssistantMessage({

            id: Date.now() + 1,

            role: "assistant",

            type: "text",

            text:
              "SmartBot generated chart data, but the chart could not be displayed.",
          });
        }

        return;
      }

      /* ======================================================
         IMAGE RESPONSE
      ====================================================== */

      if (
        data.type === "image"
      ) {

        addAssistantMessage({

          id: Date.now() + 1,

          role: "assistant",

          type: "image",

          text:
            data.response ||
            "SmartBot generated an image.",
        });

        return;
      }

      /* ======================================================
         TABLE RESPONSE
      ====================================================== */

      if (
        data.type === "table"
      ) {

        console.log(
          "Raw table response:",
          data
        );

        const tableData =
          getTableFromResponse(
            data
          );

        if (
          tableData
        ) {

          console.log(
            "Parsed table:",
            tableData
          );

          addAssistantMessage({

            id: Date.now() + 1,

            role: "assistant",

            type: "table",

            text:
              data.response ||
              data.description ||
              `Found ${tableData.rows.length} record(s).`,

            table:
              tableData,
          });

        }
        else {

          console.error(
            "Invalid table data:",
            data
          );

          addAssistantMessage({

            id: Date.now() + 1,

            role: "assistant",

            type: "text",

            text:
              data.response ||
              "SmartBot returned database records, but the table could not be displayed.",
          });
        }

        return;
      }

      /* ======================================================
         UNKNOWN RESPONSE
      ====================================================== */

      addAssistantMessage({

        id: Date.now() + 1,

        role: "assistant",

        type: "text",

        text:
          data.response ||
          data.text ||
          "SmartBot returned an unknown response.",
      });

    }
    catch (error) {

      console.error(
        "SmartBot error:",
        error
      );

      addAssistantMessage({

        id: Date.now() + 1,

        role: "assistant",

        type: "text",

        text:
          error instanceof Error
            ? `Unable to connect to SmartBot.\n\n${error.message}`
            : "Unable to connect to SmartBot.",
      });

    }
    finally {

      setLoading(false);

      setTimeout(() => {

        inputRef.current?.focus();

      }, 50);
    }
  };

  /* ==========================================================
     File upload
  ========================================================== */

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {

    const file =
      event.target.files?.[0];

    if (
      !file ||
      loading
    ) {
      return;
    }

    console.log(
      "Uploading file:",
      file.name,
      file.type,
      file.size
    );

    /* ========================================================
       Add user upload message
    ======================================================== */

    const userMessage: Message = {

      id: Date.now(),

      role: "user",

      type: "text",

      text:
        `📎 Analyze file: ${file.name}`,
    };

    setMessages(
      (previous) => [
        ...previous,
        userMessage,
      ]
    );

    setLoading(true);

    try {

      /* ======================================================
         Create multipart form
      ====================================================== */

      const formData =
        new FormData();

      formData.append(
        "file",
        file
      );

      formData.append(
        "prompt",
        "Provide a short description of this file. If this is a CSV or tabular file, provide the column names and records."
      );

      /* ======================================================
         Send file to FastAPI
      ====================================================== */

      const result =
        await fetch(
          "http://127.0.0.1:8000/upload-file",
          {
            method: "POST",

            body: formData,
          }
        );

      /* ======================================================
         HTTP error
      ====================================================== */

      if (
        !result.ok
      ) {

        let errorMessage =
          `HTTP ${result.status}: ${result.statusText}`;

        try {

          const errorData =
            await result.json();

          if (
            errorData?.detail
          ) {

            errorMessage =
              typeof errorData.detail ===
              "string"
                ? errorData.detail
                : JSON.stringify(
                    errorData.detail
                  );
          }

        }
        catch {
          // Ignore JSON parsing error.
        }

        throw new Error(
          errorMessage
        );
      }

      /* ======================================================
         Read upload response
      ====================================================== */

      const data =
        await result.json();

      console.log(
        "File upload response:",
        data
      );

      /* ======================================================
         TABLE / CSV RESPONSE
      ====================================================== */

      const tableData =
        getTableFromResponse(
          data
        );

      if (
        data.type === "table" &&
        tableData
      ) {

        /*
          Description is displayed above
          the uploaded table.
        */

        const description =
          data.description ||
          data.response ||
          data.text ||
          `File: ${file.name}`;

        addAssistantMessage({

          id: Date.now() + 1,

          role: "assistant",

          type: "table",

          text:
            description,

          table:
            tableData,
        });

        return;
      }

      /* ======================================================
         FILE RESPONSE WITH TABLE DATA BUT NO type
      ====================================================== */

      if (
        tableData
      ) {

        addAssistantMessage({

          id: Date.now() + 1,

          role: "assistant",

          type: "table",

          text:
            data.description ||
            data.response ||
            data.text ||
            `File: ${file.name}`,

          table:
            tableData,
        });

        return;
      }

      /* ======================================================
         NORMAL FILE TEXT RESPONSE
      ====================================================== */

      addAssistantMessage({

        id: Date.now() + 1,

        role: "assistant",

        type: "text",

        text:
          data.description ||
          data.text ||
          data.response ||
          "SmartBot could not generate a summary for this file.",
      });

    }
    catch (error) {

      console.error(
        "File upload error:",
        error
      );

      addAssistantMessage({

        id: Date.now() + 1,

        role: "assistant",

        type: "text",

        text:
          error instanceof Error
            ? `Unable to analyze file.\n\n${error.message}`
            : "Unable to analyze the uploaded file.",
      });

    }
    finally {

      setLoading(false);

      /*
        Reset the input so the same file
        can be selected again.
      */

      event.target.value = "";

      setTimeout(() => {

        inputRef.current?.focus();

      }, 50);
    }
  };

  /* ==========================================================
     Keyboard handling
  ========================================================== */

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {

    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {

      event.preventDefault();

      sendMessage();
    }
  };

  /* ==========================================================
     Clear conversation
  ========================================================== */

  const clearConversation = () => {

    if (
      loading
    ) {
      return;
    }

    setMessages([]);

    setMessage("");

    setTimeout(() => {

      inputRef.current?.focus();

    }, 50);
  };

  /* ==========================================================
     Render chart
  ========================================================== */

  const renderChart = (
    chart: ChartData
  ) => {

    const chartData = {

      labels:
        chart.labels,

      datasets: [
        {
          label:
            chart.label ||
            "Values",

          data:
            chart.data,

          backgroundColor: [
            "rgba(76, 175, 80, 0.85)",
            "rgba(33, 150, 243, 0.85)",
            "rgba(255, 152, 0, 0.85)",
            "rgba(156, 39, 176, 0.85)",
            "rgba(244, 67, 54, 0.85)",
            "rgba(0, 188, 212, 0.85)",
          ],

          borderColor: [
            "#388E3C",
            "#1976D2",
            "#F57C00",
            "#7B1FA2",
            "#D32F2F",
            "#0097A7",
          ],

          borderWidth: 2,
        },
      ],
    };

    /* ========================================================
       PIE
    ======================================================== */

    if (
      chart.type === "pie"
    ) {

      return (

        <div
          style={{
            width: "280px",
            height: "280px",
            maxWidth: "100%",
            margin: "10px auto",
          }}
        >

          <Pie
            data={chartData}
            options={{
              responsive: true,

              maintainAspectRatio: false,

              plugins: {

                legend: {
                  position: "bottom",
                },

                tooltip: {

                  callbacks: {

                    label: (
                      context
                    ) => {

                      const value =
                        Number(
                          context.parsed
                        );

                      const values =
                        context.dataset.data
                          .map(
                            (item) =>
                              Number(item)
                          );

                      const total =
                        values.reduce(
                          (
                            sum,
                            item
                          ) =>
                            sum + item,
                          0
                        );

                      const percentage =
                        total > 0
                          ? (
                              value /
                              total
                            ) * 100
                          : 0;

                      return (
                        `${context.label}: ` +
                        `${value} ` +
                        `(${percentage.toFixed(1)}%)`
                      );
                    },
                  },
                },
              },
            }}
          />

        </div>
      );
    }

    /* ========================================================
       BAR
    ======================================================== */

    if (
      chart.type === "bar"
    ) {

      return (

        <div
          style={{
            width: "450px",
            maxWidth: "100%",
            margin: "10px auto",
          }}
        >

          <Bar
            data={chartData}
            options={{
              responsive: true,

              maintainAspectRatio: true,

              plugins: {
                legend: {
                  display: true,
                },
              },
            }}
          />

        </div>
      );
    }

    /* ========================================================
       LINE
    ======================================================== */

    if (
      chart.type === "line"
    ) {

      return (

        <div
          style={{
            width: "450px",
            maxWidth: "100%",
            margin: "10px auto",
          }}
        >

          <Line
            data={chartData}
            options={{
              responsive: true,

              maintainAspectRatio: true,

              plugins: {
                legend: {
                  display: true,
                },
              },
            }}
          />

        </div>
      );
    }

    return null;
  };

  /* ==========================================================
     Render table
  ========================================================== */

  const renderTable = (
    table: TableData
  ) => {

    return (

      <div className="table-message">

        <div className="table-wrapper">

          <table className="data-table">

            <thead>

              <tr>

                {table.columns.map(
                  (
                    column,
                    index
                  ) => (

                    <th
                      key={index}
                    >
                      {column}
                    </th>

                  )
                )}

              </tr>

            </thead>

            <tbody>

              {table.rows.length > 0 ? (

                table.rows.map(
                  (
                    row,
                    rowIndex
                  ) => (

                    <tr
                      key={rowIndex}
                    >

                      {table.columns.map(
                        (
                          _,
                          columnIndex
                        ) => (

                          <td
                            key={
                              columnIndex
                            }
                          >
                            {
                              row[
                                columnIndex
                              ] ?? ""
                            }
                          </td>

                        )
                      )}

                    </tr>

                  )
                )

              ) : (

                <tr>

                  <td
                    colSpan={
                      table.columns.length
                    }
                    className="empty-table"
                  >
                    No records found.
                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </div>
    );
  };

  /* ==========================================================
     UI
  ========================================================== */

  return (

    <div className="smartbot-app">

      {/* ======================================================
          HEADER
      ====================================================== */}

      <header
        className="smartbot-header"
      >

        <div className="brand">

          <div className="brand-logo">

            <span>
              ✦
            </span>

          </div>

          <div className="brand-text">

            <div className="brand-name">
              SmartBot
            </div>

            <div className="brand-subtitle">
              AI Assistant
            </div>

          </div>

        </div>

        <div className="header-actions">

          <div className="online-status">

            <span
              className="online-dot"
            />

            <span>
              Online
            </span>

          </div>

          <button
            className="clear-button"
            onClick={
              clearConversation
            }
            disabled={
              loading ||
              messages.length === 0
            }
            title="Clear conversation"
          >

            <span>
              ⌫
            </span>

            <span>
              Clear
            </span>

          </button>

        </div>

      </header>

      {/* ======================================================
          CHAT AREA
      ====================================================== */}

      <main className="chat-area">

        <div className="conversation">

          {/* ==================================================
              WELCOME
          ================================================== */}

          {messages.length === 0 && (

            <div className="welcome-screen">

              <div className="welcome-logo">

                <div
                  className="welcome-logo-inner"
                >
                  ✦
                </div>

              </div>

              <h1>
                How can I help you?
              </h1>

              <p>
                Ask SmartBot a question
                about your documents,
                systems, or diagnostics.
              </p>

              <div
                className="suggestion-container"
              >

                <button
                  onClick={() =>
                    setMessage(
                      "What information is available in my documents?"
                    )
                  }
                >

                  <span>
                    📚
                  </span>

                  <span>
                    Search my documents
                  </span>

                </button>

                <button
                  onClick={() =>
                    setMessage(
                      "Ping 8.8.8.8 and analyze the result"
                    )
                  }
                >

                  <span>
                    🌐
                  </span>

                  <span>
                    Run network diagnostics
                  </span>

                </button>

                <button
                  onClick={() =>
                    setMessage(
                      "Summarize the available information"
                    )
                  }
                >

                  <span>
                    ✨
                  </span>

                  <span>
                    Summarize information
                  </span>

                </button>

              </div>

            </div>
          )}

          {/* ==================================================
              MESSAGES
          ================================================== */}

          {messages.map(
            (item) => (

              <div
                key={item.id}
                className={`message-wrapper ${
                  item.role === "user"
                    ? "user-message"
                    : "assistant-message"
                }`}
              >

                <div
                  className="message-content"
                >

                  {/* ------------------------------------------------
                      No user "U" avatar.
                      The previous U avatar has been removed.
                  ------------------------------------------------ */}

                  <div
                    className="message-body"
                  >

                    <div
                      className="message-name"
                    >

                      {item.role === "user"
                        ? "You"
                        : "SmartBot"}

                    </div>

                    {/* ==========================================
                        TEXT
                    ========================================== */}

                    {item.type === "text" && (

                      <div
                        className={`message-text ${
                          item.role === "user"
                            ? "user-text"
                            : "assistant-text"
                        }`}
                      >
                        {item.text}
                      </div>

                    )}

                    {/* ==========================================
                        CHART
                    ========================================== */}

                    {item.type === "chart" &&
                      item.chart && (

                      <div
                        className="assistant-text"
                        style={{
                          padding: "15px",
                          maxWidth: "100%",
                        }}
                      >

                        {renderChart(
                          item.chart
                        )}

                      </div>
                    )}

                    {/* ==========================================
                        IMAGE
                    ========================================== */}

                    {item.type === "image" && (

                      <div
                        className="assistant-text"
                      >
                        {item.text}
                      </div>

                    )}

                    {/* ==========================================
                        TABLE
                    ========================================== */}

                    {item.type === "table" &&
                      item.table && (

                      <div
                        className="assistant-text"
                        style={{
                          width: "100%",
                          maxWidth: "100%",
                        }}
                      >

                        {item.text && (

                          <div
                            className="table-result-message"
                          >
                            {item.text}
                          </div>

                        )}

                        {renderTable(
                          item.table
                        )}

                      </div>
                    )}

                  </div>

                </div>

              </div>
            )
          )}

          {/* ==================================================
              TYPING INDICATOR
          ================================================== */}

          {loading && (

            <div
              className="message-wrapper assistant-message"
            >

              <div
                className="message-content"
              >

                <div
                  className="message-body"
                >

                  <div
                    className="message-name"
                  >
                    SmartBot
                  </div>

                  <div
                    className="typing-bubble"
                  >

                    <span />
                    <span />
                    <span />

                  </div>

                </div>

              </div>

            </div>
          )}

          <div
            ref={messagesEndRef}
          />

        </div>

      </main>

      {/* ======================================================
          COMPOSER
      ====================================================== */}

      <footer
        className="composer-area"
      >

        <div
          className="composer-wrapper"
        >

          <div
            className="composer"
          >

            {/* ==================================================
                Hidden file input
            ================================================== */}

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.pdf,.jpg,.jpeg,.png"
              style={{
                display: "none",
              }}
              onChange={
                handleFileUpload
              }
            />

            {/* ==================================================
                Upload button
            ================================================== */}

            <button
              type="button"
              className="upload-button"
              onClick={() =>
                fileInputRef.current?.click()
              }
              disabled={
                loading
              }
              title="Upload file"
            >
              📎
            </button>

            {/* ==================================================
                Message input
            ================================================== */}

            <input
              ref={inputRef}
              type="text"
              value={message}
              onChange={
                (event) =>
                  setMessage(
                    event.target.value
                  )
              }
              onKeyDown={
                handleKeyDown
              }
              placeholder="Message SmartBot..."
              disabled={
                loading
              }
            />

            {/* ==================================================
                Send button
            ================================================== */}

            <button
              type="button"
              className="send-button"
              onClick={
                sendMessage
              }
              disabled={
                loading ||
                message.trim() === ""
              }
              title="Send message"
            >

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >

                <path
                  d="M22 2L11 13"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <path
                  d="M22 2L15 22L11 13L2 9L22 2Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

              </svg>

            </button>

          </div>

          <div
            className="composer-footer"
          >

            SmartBot can make mistakes.
            Verify important information.

            <span>
              Press Enter to send
            </span>

          </div>

        </div>

      </footer>

    </div>
  );
}

export default App;

