"use client";

import { useState } from "react";
import { Button } from "../components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "../components/ui/primitives";
import { Icon } from "../components/ui/icons";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Dialog } from "../components/ui/dialog";
import { DropdownMenu } from "../components/ui/dropdown-menu";
import { Tooltip } from "../components/ui/tooltip";
import { useToast } from "../components/ui/toast";

type Language = "C++" | "Python" | "JavaScript";

const samples = [
  {
    label: "Case 1",
    input: "nums = [2, 7, 11, 15]\ntarget = 9",
    expected: "[0, 1]",
  },
  {
    label: "Case 2",
    input: "nums = [3, 2, 4]\ntarget = 6",
    expected: "[1, 2]",
  },
  {
    label: "Case 3",
    input: "nums = [3, 3]\ntarget = 6",
    expected: "[0, 1]",
  },
];

const codeSamples: Record<Language, string[]> = {
  "C++": [
    "#include <bits/stdc++.h>",
    "using namespace std;",
    "",
    "class Solution {",
    "public:",
    "    vector<int> twoSum(vector<int>& nums, int target) {",
    "        // Implement the solution here",
    "        return {};",
    "    }",
    "};",
  ],
  Python: [
    "class Solution:",
    "    def twoSum(self, nums, target):",
    "        # Implement the solution here",
    "        return []",
  ],
  JavaScript: [
    "var twoSum = function(nums, target) {",
    "  // Implement the solution here",
    "  return [];",
    "};",
  ],
};

function ProblemDescription() {
  return (
    <div className="space-y-6 text-sm leading-6 text-muted">
      <section>
        <h2 className="mb-2 text-base font-semibold text-foreground">
          Problem Statement
        </h2>
        <p>
          Given an array of integers <code className="code-font text-foreground">nums</code> and an
          integer <code className="code-font text-foreground">target</code>, return the indices of
          the two numbers such that they add up to the target.
        </p>
        <p className="mt-2">
          You may assume that each input has exactly one solution, and you
          may not use the same element twice.
        </p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-foreground">Example 1</h3>
        <div className="rounded-xl border border-border bg-surface-muted/70 p-3.5">
          <p><strong className="text-foreground">Input:</strong> nums = [2, 7, 11, 15], target = 9</p>
          <p><strong className="text-foreground">Output:</strong> [0, 1]</p>
          <p className="mt-2">
            <strong className="text-foreground">Explanation:</strong> nums[0] + nums[1] = 2 + 7 = 9.
          </p>
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-foreground">Example 2</h3>
        <div className="rounded-xl border border-border bg-surface-muted/70 p-3.5">
          <p><strong className="text-foreground">Input:</strong> nums = [3, 2, 4], target = 6</p>
          <p><strong className="text-foreground">Output:</strong> [1, 2]</p>
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-foreground">Constraints</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>2 ≤ nums.length ≤ 10⁴</li>
          <li>−10⁹ ≤ nums[i] ≤ 10⁹</li>
          <li>−10⁹ ≤ target ≤ 10⁹</li>
          <li>Exactly one valid answer exists.</li>
        </ul>
      </section>
    </div>
  );
}

export default function HomePage() {
  const { notify } = useToast();
  const [bookmarked, setBookmarked] = useState(false);
  const [language, setLanguage] = useState<Language>("C++");
  const [activeCase, setActiveCase] = useState("0");
  const [outputTab, setOutputTab] = useState("testcases");
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [customInput, setCustomInput] = useState("nums = [2, 7, 11, 15]");
  const [customTarget, setCustomTarget] = useState("9");

  const sample =
    samples[Number(activeCase)] ?? samples[0];

  return (
    <div className="mx-auto max-w-[1800px] space-y-5">
      <section
        id="overview"
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
      >
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="info">DAY 03 · UI FOUNDATION</Badge>
            <Badge variant="outline">Workspace preview</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Problem-solving workspace
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            A light, accessible coding workspace built on reusable
            AlgoArenaAI components.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="success">
            <span className="size-1.5 rounded-full bg-success" />
            UI ready
          </Badge>
          <Button
            variant="outline"
            onClick={() =>
              notify("Workspace preferences", {
                description:
                  "The preferences dialog will be expanded in a later milestone.",
              })
            }
          >
            <Icon name="settings" size={16} />
            Preferences
          </Button>
        </div>
      </section>

      <section
        id="problem-workspace"
        aria-label="Problem-solving workspace"
        className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.25fr)]"
      >
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center justify-between gap-3">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  notify("Problem library will be connected in a later milestone.")
                }
              >
                <Icon name="arrow-left" size={15} />
                Back to Problems
              </Button>

              <div className="flex items-center gap-1">
                <Tooltip
                  label={bookmarked ? "Remove bookmark" : "Bookmark problem"}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={bookmarked ? "Remove bookmark" : "Bookmark problem"}
                    aria-pressed={bookmarked}
                    onClick={() => {
                      setBookmarked((current) => !current);
                      notify(
                        bookmarked ? "Bookmark removed." : "Problem bookmarked.",
                        { variant: "success" },
                      );
                    }}
                  >
                    <Icon name="bookmark" size={18} />
                  </Button>
                </Tooltip>

                <DropdownMenu
                  label="Problem actions"
                  items={[
                    {
                      label: "Report a problem",
                      onSelect: () =>
                        notify("Problem reporting will be connected later."),
                    },
                    {
                      label: "Copy problem link",
                      onSelect: () =>
                        notify("Share links will be implemented with problem routing."),
                    },
                  ]}
                />
              </div>
            </div>

            <CardTitle className="mt-1 text-2xl sm:text-[27px]">
              Two Sum
            </CardTitle>

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant="success">Easy</Badge>
              <Badge>Array</Badge>
              <Badge>Hashing</Badge>
              <Badge>Interview</Badge>
            </div>
          </CardHeader>

          <div className="px-5 sm:px-6">
           <Tabs defaultValue="description" ariaLabel="Problem content tabs">
              <TabsList>
                <TabsTrigger value="description">Description</TabsTrigger>
                <TabsTrigger value="editorial">Editorial</TabsTrigger>
                <TabsTrigger value="solutions">Solutions</TabsTrigger>
                <TabsTrigger value="submissions">Submissions</TabsTrigger>
                <TabsTrigger value="discuss">Discuss</TabsTrigger>
              </TabsList>

              <TabsContent value="description" className="py-5">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      notify("Problem translations will be added with localization.")
                    }
                  >
                    <Icon name="globe" size={15} />
                    English
                    <Icon name="chevron-down" size={14} />
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      notify("AI explanations will be connected in a future AI milestone.", {
                        description: "No AI request was sent.",
                      })
                    }
                  >
                    <Icon name="sparkles" size={15} />
                    Explain with AI
                  </Button>
                </div>

                <ProblemDescription />
              </TabsContent>

              <TabsContent value="editorial" className="py-5">
                <h2 className="font-semibold">Editorial</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Editorial content will be connected to the problem-content
                  module when that feature is implemented.
                </p>
              </TabsContent>

              <TabsContent value="solutions" className="py-5">
                <h2 className="font-semibold">Solutions</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Curated solutions, explanations, and complexity analysis
                  will appear here when the solutions module is available.
                </p>
              </TabsContent>

              <TabsContent value="submissions" className="py-5">
                <h2 className="font-semibold">Submissions</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Submission history will appear after the authentication,
                  database, and judge workflows are implemented.
                </p>
              </TabsContent>

              <TabsContent value="discuss" className="py-5">
                <h2 className="font-semibold">Discussion</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Community discussions will be added with moderation and
                  reporting support.
                </p>
              </TabsContent>
            </Tabs>
          </div>
        </Card>

        <div className="grid min-w-0 gap-4">
          <Card className="min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
              <DropdownMenu
                label="Select programming language"
                trigger={
                  <>
                    {language}
                    <Icon name="chevron-down" size={14} />
                  </>
                }
                items={[
                  {
                    label: "C++",
                    onSelect: () => setLanguage("C++"),
                  },
                  {
                    label: "Python",
                    onSelect: () => setLanguage("Python"),
                  },
                  {
                    label: "JavaScript",
                    onSelect: () => setLanguage("JavaScript"),
                  },
                ]}
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    notify("The code editor is currently a read-only UI preview.")
                  }
                >
                  <Icon name="layers" size={15} />
                  Editor options
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    notify("AI code assistance is not connected yet.", {
                      description: "No code was submitted to an AI provider.",
                    })
                  }
                >
                  <Icon name="sparkles" size={15} />
                  AI Assist
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto bg-surface-solid">
              <div className="flex min-h-[340px] min-w-[440px] sm:min-h-[410px]">
                <div className="code-font select-none border-r border-border bg-surface-muted/55 px-3 py-5 text-right text-xs leading-[26px] text-muted">
                  {codeSamples[language].map((_, index) => (
                    <div key={index}>{index + 1}</div>
                  ))}
                </div>

                <pre
                  aria-label="Read-only code editor preview"
                  className="code-font flex-1 overflow-x-auto px-4 py-5 text-[12px] leading-[26px] text-foreground sm:text-[13px]"
                >
                  {codeSamples[language].join("\n")}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/30 p-4">
              <p className="text-xs text-muted">
                Read-only preview · Execution not connected
              </p>

              <div className="flex items-center gap-2">
                <Button variant="secondary" disabled>
                  <Icon name="play" size={15} />
                  Run
                </Button>
                <Button disabled>
                  <Icon name="send" size={15} />
                  Submit
                </Button>
              </div>
            </div>
          </Card>

          <Card className="min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 pt-3">
              <Tabs
                value={outputTab}
                onValueChange={setOutputTab}
                defaultValue="testcases"
                className="min-w-0 flex-1"
              >
                <TabsList>
                  <TabsTrigger value="testcases">Testcase</TabsTrigger>
                  <TabsTrigger value="output">Output</TabsTrigger>
                  <TabsTrigger value="feedback">AI Feedback</TabsTrigger>
                </TabsList>
              </Tabs>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomDialogOpen(true)}
              >
                <Icon name="plus" size={15} />
                Custom Testcase
              </Button>
            </div>

            {outputTab === "testcases" ? (
              <div className="p-4">
                <div className="mb-4 flex flex-wrap gap-2">
                  {samples.map((item, index) => (
                    <Button
                      key={item.label}
                      variant={activeCase === String(index) ? "secondary" : "ghost"}
                      size="sm"
                      aria-pressed={activeCase === String(index)}
                      onClick={() => setActiveCase(String(index))}
                    >
                      {item.label}
                    </Button>
                  ))}
                  <Badge variant="outline">Custom: {customInput ? "1" : "0"}</Badge>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="min-w-0">
                    <label className="mb-2 block text-xs font-semibold text-muted">
                      Input
                    </label>
                    <pre className="code-font min-h-24 whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-muted/65 p-3 text-xs leading-6">
                      {sample.input}
                    </pre>
                  </div>

                  <div className="min-w-0">
                    <label className="mb-2 block text-xs font-semibold text-muted">
                      Expected Output
                    </label>
                    <pre className="code-font min-h-24 whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-muted/65 p-3 text-xs leading-6">
                      {sample.expected}
                    </pre>
                  </div>
                </div>
              </div>
            ) : outputTab === "output" ? (
              <div className="p-5">
                <Badge variant="outline">Not executed</Badge>
                <p className="mt-3 text-sm leading-6 text-muted">
                  No execution results are available. The isolated judge and
                  execution worker will be added in a later milestone.
                </p>
              </div>
            ) : (
              <div className="p-5">
                <Badge variant="outline">AI not connected</Badge>
                <p className="mt-3 text-sm leading-6 text-muted">
                  AI feedback will be available after the AI gateway, job
                  processing, and output-validation pipeline are implemented.
                </p>
              </div>
            )}
          </Card>
        </div>
      </section>

      <Card id="component-library" className="overflow-hidden">
        <CardHeader>
          <CardTitle>Component foundation</CardTitle>
          <p className="text-sm leading-6 text-muted">
            Shared visual primitives used across the workspace.
          </p>
        </CardHeader>

        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() =>
                notify("Success notification", {
                  description: "The toast component is working.",
                  variant: "success",
                })
              }
            >
              Primary button
            </Button>

            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Destructive</Button>

            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="danger">Error</Badge>
            <Badge variant="info">Info</Badge>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() =>
                notify("Interactive controls are ready for integration.")
              }
            >
              <Icon name="check" size={16} />
              Test feedback
            </Button>

            <Button
              variant="outline"
              onClick={() => setCustomDialogOpen(true)}
            >
              Open dialog
            </Button>

            <DropdownMenu
              label="Demo component menu"
              items={[
                {
                  label: "Show success",
                  onSelect: () =>
                    notify("Demo action completed.", { variant: "success" }),
                },
                {
                  label: "Show informational message",
                  onSelect: () =>
                    notify("This is an informational notification."),
                },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={customDialogOpen}
        onOpenChange={setCustomDialogOpen}
        title="Custom testcase"
        description="Edit the local preview input. This does not execute code."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCustomDialogOpen(false)}
            >
              Cancel
            </Button>

            <Button
              onClick={() => {
                setActiveCase("0");
                setCustomDialogOpen(false);
                notify("Custom input saved for the current UI preview.", {
                  description: `Target: ${customTarget}`,
                  variant: "success",
                });
              }}
            >
              Save preview
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            Input
            <Input
              value={customInput}
              onChange={(event) => setCustomInput(event.target.value)}
              placeholder="Enter testcase input"
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Target
            <Input
              value={customTarget}
              onChange={(event) => setCustomTarget(event.target.value)}
              inputMode="numeric"
              placeholder="Target value"
            />
          </label>
        </div>
      </Dialog>
    </div>
  );
}