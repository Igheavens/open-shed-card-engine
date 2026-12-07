Feature: Field & Found Chat with sample data
  Background:
    Given Field & Found Chat is open against an isolated sample-data service

  Scenario: A saved answer includes its source
    Given sample record 6 contains the Woven Cotton Throw price of £36
    When I ask "How much does the Woven Cotton Throw cost?"
    Then Chat displays "£36."
    And the source is "Supabase · session_6_practice_questions · ID 6"

  Scenario: A missing answer has no source
    Given no sample record contains Sunday closing hours
    When I ask "What time does the Field & Found store close on Sundays?"
    Then Chat displays "Sorry, I don't have an answer for that. Please ask another question."
    And the source line says "No matching record"
    And no Retry button is shown

  Scenario: Retry resends the same question after a simulated outage
    Given sample record 6 contains the Woven Cotton Throw price of £36
    And the sample service returns HTTP 503 for the first request only
    When I ask "How much does the Woven Cotton Throw cost?"
    Then Chat displays "The question could not be checked. Please try again."
    And no answer or source is shown for that attempt
    When I click Retry without retyping the question
    Then Retry is disabled while the request is pending
    And exactly one retry sends the original question and receives HTTP 200
    And Chat displays "£36."
    And the source is "Supabase · session_6_practice_questions · ID 6"
