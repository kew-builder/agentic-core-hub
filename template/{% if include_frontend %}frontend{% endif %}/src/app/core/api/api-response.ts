/**
 * Every successful API body is `{ success: true, message, data }`. Feature services return
 * `data` only, so components never see the wrapper. (Errors never get here: the error
 * interceptor turns them into ApiError first, based on the HTTP status.)
 */
export function dataOf<T>(response: { data: T | null }): T {
  if (response.data === null) throw new Error('The API returned success without data.');
  return response.data;
}
