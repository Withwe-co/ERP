import styled from "styled-components";
import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {toast} from 'react-toastify';
import {Edit,Plus,RefreshCw,Archive, Underline} from 'lucide-react'

// Components
import Card from "../common/Card";
import Button from '../common/Button';
import Modal from '../common/Modal';
import WbsUploadForm from './WbsUploadForm';
import TaskCreateForm from "./task/TaskCreateForm";
import {TaskResponse,} from "../../types/task";
import TaskDetail from "./task/TaskDetail";
import { getSelectableWbsOptions } from "./task/wbsOptions";

// Api
import {WbsApi, taskApi, holidayApi, type Wbs} from '../../services/api'



// 전체 테이블 테두리
const TableFrame = styled.div`
    border: 1px solid #e0e0e0;
    background: #fff;
`;

// 실제 테이블 스크롤 영역
const TableWrapper = styled.div`
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
        display: none;
    }
`;

// 날짜 영역 전용 스크롤바
const DateScrollbar = styled.div`
    overflow-x: auto;
    overflow-y: hidden;
    min-height: 12px;

    &::-webkit-scrollbar {
        height: 12px;
    }

    &::-webkit-scrollbar-track {
        background: #f1f5f9;
        border-radius: 6px;
    }

    &::-webkit-scrollbar-thumb {
        background: #94a3b8;
        border-radius: 6px;
    }

    &::-webkit-scrollbar-thumb:hover {
        background: #64748b;
    }
`;

const StyledTable = styled.table`
  width: ${({}) => 'auto'};
  border-collapse: collapse;
  table-layout: fixed; /* 열 너비를 내용이 아니라 지정값으로 고정 */
  text-align: center;
  font-size: 14px;

  th, td {
    border: 1px solid #e0e0e0;
    padding: 8px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis; /* 긴 내용은 ... 처리 */
    box-sizing: border-box;
  }

  th {
    background-color: #f5f5f5;
    font-weight: bold;
  }
`;

// 날짜 칸이 이어지는 타임라인 바 (끊기지 않고 연결됨)
const GanttBar = styled.div<{ color?: string }>`
  position: absolute;
  top: 8px;
  bottom: 8px;
  background-color: ${({ color }) => color ?? '#3b82f6'};
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 11px;
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0,0,0,0.1);
  z-index: 2;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 8px;
`;

const StyledRow = styled.tr` 
  position: relative;
`;

interface WbsManagementPageProps {
    projectId: number;
    projectName: string;
    projectStartDate: string;
    projectDueDate: string;
}

const Container = styled.div`
  padding: 20px;
`;

// 버튼 컨데이너
const ActionButtons = styled.div`
  display: flex;
  gap: 16px;
  margin-left: auto;
`;

// 버튼 컨테이너 용도
const FilterContainer = styled.div`
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  align-items: center;
`;

const WbsManagementPage: React.FC<WbsManagementPageProps> = ({
    projectId,
    projectName,
    projectStartDate,
    projectDueDate,
}) => {

    // WBS 추가 FormModalOpen
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    
    // 태스크 추가 FormModalOpen
    const [isTaskFormModalOpen, setIsTaskFormModalOpen] = useState(false);

    // WBS 수정
    const [editingWbs, setEditingWbs] = useState<Wbs | null>(null);

    // 태스크 수정
    const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);

    // 태스크 상세
    const [detailTask, setDetailTask] = useState<TaskResponse | null>(null);

    const queryClient = useQueryClient();

    // 차트 일정 보기 조절
    type GanttViewMode = 'day' | 'week' | 'month';
    const [ganttViewMode, setGanttViewMode] = useState<GanttViewMode>('day');

    // 실제 테이블 스크롤
    const tableWrapperRef = useRef<HTMLDivElement>(null);

    // 날짜 영역 전용 스크롤바
    const dateScrollbarRef = useRef<HTMLDivElement>(null);

    // wbs 생성 모달 오픈
    const openCreateModal = () => {
        setEditingWbs(null);
        setIsFormModalOpen(true);
    }
    // wbs 수정 모달 오픈
    const openEditModal = (wbs:Wbs) =>{
        setEditingWbs(wbs);
        setIsFormModalOpen(true);
    }

    //태스크 수정 모달 오픈
    const openEditTaskModal = (Task:TaskResponse) =>{
        setEditingTask(Task);
        setIsTaskFormModalOpen(true);
    }

    // 태스크 보류
    const handleArchive = async (task: TaskResponse) => {
        try {
            const response = await taskApi.archiveTask(task.id);
            toast.success(response.message);
            await queryClient.invalidateQueries({queryKey: ['tasks', projectId],});
            return true;
        } catch {
            toast.error("태스크 보류 중 오류가 발생했습니다.");
            return false;
        }
    };

    // 태스크 진행
    const handleRestore = async (task: TaskResponse) => {
        try {
            const response = await taskApi.restoreTask(task.id);
            toast.success(response.message);
            await queryClient.invalidateQueries({queryKey: ['tasks', projectId],});
            return true;
        } catch {
            toast.error("태스크 진행 처리 중 오류가 발생했습니다.");
            return false;
        }
    };

    // 태스크 삭제
    const handleDelete = async (task: TaskResponse) => {
        try {
            if (!window.confirm("정말로 이 태스크를 삭제하시겠습니까?")) {return false;}

            const response = await taskApi.deleteTask(task.id);
            toast.success(response.message);
            await queryClient.invalidateQueries({queryKey: ['tasks', projectId],});
            return true;
        } catch {
            toast.error("태스크 삭제 중 오류가 발생했습니다.");
            return false;
        }
    };

    // wbs 목록 불러오기
    const {
        data: tasks = [],
        isLoading,
        isError,
    } = useQuery({
        queryKey: ['projectwbs', projectId],
        queryFn: () => WbsApi.getWbsList(projectId),
        enabled: Boolean(projectId),
    });

    // wbs 순서 설정
    const sortedWbs = [...tasks].sort((a, b) => {
        const aOrder = a.wbs_order ?? Number.MAX_SAFE_INTEGER;
        const bOrder = b.wbs_order ?? Number.MAX_SAFE_INTEGER;

        // 1차: DB의 wbs_order 순서
        if (aOrder !== bOrder) {
            return aOrder - bOrder;
        }

        // 2차: 같은 순서값이거나 순서값이 없을 때 WBS 코드 순서
        return a.wbs_code.localeCompare(b.wbs_code, undefined, {
            numeric: true,
        });
    });

    const selectableWbsOptions = getSelectableWbsOptions(sortedWbs);

    // Task 이름 + 일정 불러오기
    const { data: taskList = [] } = useQuery({
        queryKey: ['tasks', projectId],
        queryFn: () => taskApi.getTasks(projectId),
        enabled: Boolean(projectId),
    });

    const Depth1 = 200;
    const Depth2 = 200;
    const Depth3 = 200;
    const cellWidthByMode: Record<GanttViewMode, number> = {
        day: 40,
        week: 160,
        month: 250,
    };
    const cellWidth = cellWidthByMode[ganttViewMode];

    // 고정 영역 전체 너비
    const fixedWidth = Depth1 + Depth2 + Depth3;

    // 고정 열 공통 스타일
    const stickyCell = (left: number, background = '#fff'): React.CSSProperties => ({
        position: 'sticky',
        left,
        zIndex: 3,
        background,
        textAlign: 'center',
        boxShadow: 'inset -1px 0 #e0e0e0',
    });

    // 오늘 날짜
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Seoul'});

    // 프로젝트 기간으로 타임라인 범위 설정
    const timelineStart = projectStartDate?.slice(0, 10) ?? '';
    const timelineEnd = projectDueDate?.slice(0, 10) ?? '';

    const timelineYears = Array.from(new Set([timelineStart, timelineEnd].filter(Boolean).map((date) => Number(date.slice(0, 4)))));

    const {
    data: holidays = [],
    isError: isHolidayLoadError,
    } = useQuery({
    queryKey: ['korean-holidays', timelineYears],
    queryFn: async () => {
        const results = await Promise.all(timelineYears.map((year) => holidayApi.getByYear(year)));

        return results.flat();
    },
        enabled: timelineYears.length > 0,
        staleTime: 1000 * 60 * 60 * 24, // 하루 동안 캐시
        retry: 1,
    });

    const holidayDateSet = new Set(holidays.map((holiday) => holiday.date));

    const toUtcDate = (dateString: string) => {
        const [year, month, day] = dateString.slice(0, 10).split('-').map(Number);

        return Date.UTC(year, month - 1, day);
    };

    const getDayOffset = (dateString: string, baseDate: string) => {
        const oneDay = 1000 * 60 * 60 * 24;

        return Math.floor((toUtcDate(dateString) - toUtcDate(baseDate)) / oneDay);
    };

    const getDayColumnStyle = (date: string,holidayDates: Set<string>,) => {
        const day = new Date(`${date}T00:00:00Z`).getUTCDay();

        // 공휴일 또는 일요일: 빨강
        if (holidayDates.has(date) || day === 0) {
            return {
            color: '#dc2626',
            background: '#fef2f2',
            };
        }

        // 토요일: 파랑
        if (day === 6) {
            return {
            color: '#2563eb',
            background: '#eff6ff',
            };
        }

        return {
            color: 'inherit',
            background: '#fff',
        };
    };

    interface TimelineColumn {
        key: string;
        label: string;
        startDate: string;
        endDate: string;
    }

    const formatDate = (date: Date) => date.toISOString().slice(0, 10);

    const addDays = (dateString: string, amount: number) => {
        const date = new Date(`${dateString}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + amount);
        return formatDate(date);
    };

    const getMonthStart = (dateString: string) => `${dateString.slice(0, 7)}-01`;
    const getMonthEnd = (dateString: string) => {
        const date = new Date(`${getMonthStart(dateString)}T00:00:00Z`);
        date.setUTCMonth(date.getUTCMonth() + 1);
        date.setUTCDate(0);
        return formatDate(date);
    };

    const timelineColumns: TimelineColumn[] = (() => {
        if (!timelineStart || !timelineEnd) {
            return [];
        }

        // 일 단위
        if (ganttViewMode === 'day') {
            return Array.from(
                { length: getDayOffset(timelineEnd, timelineStart) + 1 },
                (_, index) => {
                    const date = addDays(timelineStart, index);

                    return {
                        key: date,
                        label: String(new Date(`${date}T00:00:00Z`).getUTCDate()),
                        startDate: date,
                        endDate: date,
                    };
                },
            );
        }

        // 주 단위
        if (ganttViewMode === 'week') {
            const columns: TimelineColumn[] = [];

            const firstDate = new Date(`${timelineStart}T00:00:00Z`);
            const dayOfWeek = (firstDate.getUTCDay() + 6) % 7; // 월요일: 1
            firstDate.setUTCDate(firstDate.getUTCDate() - dayOfWeek);

            let cursor = formatDate(firstDate);

            while (cursor <= timelineEnd) {
                const weekEnd = addDays(cursor, 6);

                // 프로젝트 기간 밖의 부분은 잘라냄
                const columnStart = cursor < timelineStart ? timelineStart : cursor;
                const columnEnd = weekEnd > timelineEnd ? timelineEnd : weekEnd;

                columns.push({
                    key: cursor,
                    label: `${columnStart.slice(5).replace('-', '/')} ~ ${columnEnd
                    .slice(5)
                    .replace('-', '/')}`,
                    startDate: columnStart,
                    endDate: columnEnd,
                });

                cursor = addDays(cursor, 7);
            }

            return columns;
        }

        // 월 단위
        const columns: TimelineColumn[] = [];
        let cursor = getMonthStart(timelineStart);

        while (cursor <= timelineEnd) {
            const monthEnd = getMonthEnd(cursor);

            const columnStart = cursor < timelineStart ? timelineStart : cursor;
            const columnEnd = monthEnd > timelineEnd ? timelineEnd : monthEnd;

            const [year, month] = cursor.slice(0, 7).split('-');

            columns.push({
            key: cursor,
            label: `${year}년 ${Number(month)}월`,
            startDate: columnStart,
            endDate: columnEnd,
            });

            const nextMonth = new Date(`${cursor}T00:00:00Z`);
            nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
            cursor = formatDate(nextMonth);
        }

        return columns;
    })();

    // 날짜 영역 전체 너비
    const dateWidth = timelineColumns.length * cellWidth;

    // 전체 테이블 너비
    const tableWidth = fixedWidth + dateWidth;

    // 오늘 날짜가 포함된 열의 인덱스
    const todayIndex = timelineColumns.findIndex(
        (column) =>
            today >= column.startDate &&
            today <= column.endDate,
    );

    // 오늘 날짜가 프로젝트 기간에 없으면 마지막 열로 이동
    const initialIndex = todayIndex >= 0 ? todayIndex : timelineColumns.length - 1;

    // 최초 스크롤 거리
    const initialOffset = Math.max(0, initialIndex) * cellWidth;

    // 최초 표시 날짜를 맨 앞으로 이동시키기 위한 최소 너비
    const minWidth = `calc(100% + ${initialOffset}px)`;

    // 테이블과 하단 스크롤바 위치 동기화
    const syncScroll = React.useCallback((left: number) => {
        const elements = [
            tableWrapperRef.current,
            dateScrollbarRef.current,
        ];

        elements.forEach((element) => {
            if (element && element.scrollLeft !== left) {
                element.scrollLeft = left;
            }
        });
    }, []);

    // 스크롤 이벤트
    const handleScroll = (
        event: React.UIEvent<HTMLDivElement>,
    ) => {
        syncScroll(event.currentTarget.scrollLeft);
    };

    // 최초 진입 및 일/주/월 변경 시 오늘 또는 프로젝트 종료일로 이동
    React.useLayoutEffect(() => {
        syncScroll(initialOffset);
    }, [projectId, ganttViewMode, initialOffset, syncScroll]);

    const taskByWbsCode = taskList.reduce<Record<string, typeof taskList>>((result, task) => {
        (result[task.wbs_code] ??= []).push(task);

        return result;
    }, {});
        
    const tableRows = sortedWbs.filter((task) => task.wbs_code.split('.').length === 1) .flatMap((parent) => {
        const parentTasks = taskByWbsCode[parent.wbs_code] ?? [];
        const children = sortedWbs.filter((task) =>  task.wbs_code.split('.').length === 2 &&task.parent_wbs === parent.wbs_code);
        
        const parentTaskRows = parentTasks.map((linkedTask, index) => ({parent,child: null,linkedTask,showParent: index === 0,showChild: false,}));

        const childRows=children.flatMap((child, childIndex) => {
            const childTasks = taskByWbsCode[child.wbs_code] ?? [];
    
            if (childTasks.length === 0){
                return [{parent,child,linkedTask: null,showParent: parentTasks.length === 0 && childIndex === 0,showChild: true}];
            }

            return childTasks.map((linkedTask, index) => ({parent,child,linkedTask,showParent:parentTasks.length === 0 && childIndex === 0 && index === 0,showChild: index === 0}));
        });

        if (parentTaskRows.length === 0 && childRows.length === 0) {
            return [{parent,child: null,linkedTask: null,showParent: true,showChild: false,}];
        }

        return [...parentTaskRows, ...childRows];
    });

    return(
        <>
        <Container>
            <FilterContainer>
                <ActionButtons>
                    <Button
                        variant={ganttViewMode === 'day' ? 'primary' : 'outline'}
                        onClick={() => setGanttViewMode('day')}
                    >
                        일
                    </Button>

                    <Button
                        variant={ganttViewMode === 'week' ? 'primary' : 'outline'}
                        onClick={() => setGanttViewMode('week')}
                    >
                        주
                    </Button>

                    <Button
                        variant={ganttViewMode === 'month' ? 'primary' : 'outline'}
                        onClick={() => setGanttViewMode('month')}
                    >
                        월
                    </Button>
                    <Button
                        onClick={() => {setEditingTask(null); setIsTaskFormModalOpen(true);}}       
                        title="태스크 추가"
                        style={{width: '130px',height: '42px'}}
                    >
                        <Plus size={16}/>
                        태스크 추가
                    </Button>
                    <Button
                        onClick={() => {setEditingWbs(null); setIsFormModalOpen(true);}} 
                        title="WBS 추가"
                        style={{width: '130px',height: '42px'}}
                    >
                        <Plus size={16}/>
                        WBS 추가
                    </Button>
                </ActionButtons>
            </FilterContainer>
            <Card>
                <TableFrame>
                    <TableWrapper
                        ref={tableWrapperRef}
                        onScroll={handleScroll}
                    >
                        <div style={{width: tableWidth, minWidth,}}>
                            <StyledTable style={{ width: `${tableWidth}px` }}>
                                <colgroup>
                                    <col style={{ width: `${Depth1}px` }} />
                                    <col style={{ width: `${Depth2}px` }} />
                                    <col style={{ width: `${Depth3}px` }} />
                                    {timelineColumns.map((column) => (
                                        <col key={column.key} style={{ width: `${cellWidth}px` }} />
                                    ))}
                                </colgroup>

                                <thead>
                                    <tr>
                                    <th style={stickyCell(0, '#f5f5f5')}>구분</th>
                                    <th style={stickyCell(Depth1, '#f5f5f5')}>분류</th>
                                    <th style={stickyCell(Depth1 + Depth2, '#f5f5f5')}>작업</th>
                                    {timelineColumns.map((column) => {
                                        const dateStyle = ganttViewMode === 'day'? getDayColumnStyle(column.startDate, holidayDateSet): { color: 'inherit', background: '#f5f5f5' };

                                        return (
                                            <th
                                                key={column.key}
                                                style={{
                                                    textAlign: 'center',
                                                    color: dateStyle.color,
                                                    background: dateStyle.background,
                                                }}
                                            >
                                                {column.label}
                                            </th>
                                        );
                                    })}
                                    </tr>
                                </thead>
                                <tbody>
                                    {tableRows.map(({ parent, child,linkedTask, showParent, showChild,}) => {
                                        const chartStartDate = linkedTask?.planned_start_date;
                                        const chartEndDate = linkedTask?.planned_end_date;
                                        const hasTaskSchedule = Boolean(chartStartDate && chartEndDate);

                                        let ganttStartIndex = -1;
                                        let ganttColumnCount = 0;
                                        let showGanttBar = false;

                                        if (hasTaskSchedule) {
                                            const startColumnIndex = timelineColumns.findIndex(
                                                (column) =>
                                                    chartStartDate >= column.startDate &&
                                                    chartStartDate <= column.endDate,
                                            );

                                            const endColumnIndex = timelineColumns.findIndex(
                                                (column) =>
                                                    chartEndDate >= column.startDate &&
                                                    chartEndDate <= column.endDate,
                                            );

                                            showGanttBar = startColumnIndex !== -1 && endColumnIndex !== -1;

                                            if (showGanttBar) {
                                                ganttStartIndex = Math.min(startColumnIndex, endColumnIndex);

                                                const ganttEndIndex = Math.max(startColumnIndex, endColumnIndex);
                                                ganttColumnCount = ganttEndIndex - ganttStartIndex + 1;
                                            }
                                        }
                                        const parentRowSpan = tableRows.filter((row) => row.parent.id === parent.id,).length;
                                        const childRowSpan = child? tableRows.filter((row) => row.child?.id === child.id).length: 0;

                                        // 지난 날짜 카운트
                                        const pastColumnCount = showGanttBar? timelineColumns.slice(ganttStartIndex, ganttStartIndex + ganttColumnCount).filter((column) => column.endDate < today).length: 0;
                                        const remainingColumnCount = ganttColumnCount - pastColumnCount;

                                        return (
                                            <StyledRow key={`${child?.id ?? parent.id}-${linkedTask?.id ?? 'empty'}`}>
                                                {showParent && (
                                                    <td
                                                        rowSpan={parentRowSpan}
                                                        onClick={() => openEditModal(parent)}
                                                        style={{
                                                            ...stickyCell(0, '#fafafa'),
                                                            cursor: 'pointer',
                                                            fontWeight: '500',
                                                            textAlign: 'center',
                                                            verticalAlign: 'middle',
                                                        }}
                                                    >
                                                        {parent.wbs_name}
                                                    </td>
                                                )}

                                                {child ? (
                                                    showChild &&(
                                                    <td
                                                        rowSpan={childRowSpan}
                                                        onClick={() => openEditModal(child)}
                                                        style={{
                                                            ...stickyCell(Depth1),
                                                            cursor: 'pointer',
                                                            textAlign: 'center',
                                                            fontWeight: '500',
                                                            paddingLeft: '12px',
                                                            verticalAlign: 'middle',
                                                        }}
                                                    >
                                                        {child.wbs_name}
                                                    </td>
                                                    )
                                                ) : (
                                                    <td style={stickyCell(Depth1)} />
                                                )}

                                                <td
                                                    onClick={() => {if (linkedTask) {setDetailTask(linkedTask);}}}
                                                    style={{
                                                        ...stickyCell(Depth1 + Depth2),
                                                        cursor: 'pointer',
                                                        textAlign: 'center',
                                                        fontWeight: '500',
                                                        paddingLeft: '12px',
                                                        textDecoration: linkedTask?.status === 'DONE' ? 'line-through' : 'none',
                                                        color: linkedTask?.status === 'DONE' ? '#9ca3af' : 'inherit',
                                                    }}
                                                >
                                                {linkedTask?.task_name ?? ''}
                                                </td>
                                                {timelineColumns.map((column, index) => {
                                                    const isTodayColumn = today >= column.startDate && today <= column.endDate;
                                                    const dateStyle =ganttViewMode === 'day'? getDayColumnStyle(column.startDate, holidayDateSet): { background: '#fff' };
                                                    
                                                    // 일정이 존재하는 오늘 날짜에도 배경을 동일하게 설정하기 위한 변수들
                                                    const isTodayInMergedCell =todayIndex >= ganttStartIndex && todayIndex < ganttStartIndex + ganttColumnCount;
                                                    const todayOffsetInMergedCell = todayIndex - ganttStartIndex;
                                                    const todayLeft = todayOffsetInMergedCell * cellWidth;
                                                    const todayRight = (todayOffsetInMergedCell + 1) * cellWidth;

                                                    // 간트 바가 시작하는 날짜 칸: 필요한 날짜 칸 수만큼 가로 병합
                                                    if (showGanttBar && index === ganttStartIndex) {
                                                        return (
                                                        <td
                                                            key={column.key}
                                                            colSpan={ganttColumnCount}
                                                            style={{
                                                                position: 'relative',
                                                                backgroundColor: '#fff',
                                                                backgroundOrigin: 'border-box',
                                                                backgroundClip: 'border-box',
                                                                backgroundImage: isTodayInMergedCell ? `linear-gradient(to right,transparent ${todayLeft}px,#FFF3CD ${todayLeft}px,#FFF3CD ${todayRight}px,transparent ${todayRight}px)`: undefined,
                                                            }}
                                                        >
                                                        {/* 이미 지난 일정 구간 */}
                                                        {pastColumnCount > 0 && (
                                                        <GanttBar
                                                            color="#9CA3AF"
                                                            onClick={() => {setDetailTask(linkedTask);}}
                                                            style={{
                                                                cursor: 'pointer',
                                                                left: '2px',
                                                                width: `${pastColumnCount * cellWidth -2}px`,
                                                            }}
                                                        />
                                                        )}

                                                        {/* 오늘부터 남은 일정 구간 */}
                                                        {remainingColumnCount > 0 && (
                                                        <GanttBar
                                                            color="#3B82F6"
                                                            onClick={() => {setDetailTask(linkedTask);}}
                                                            style={{
                                                                cursor: 'pointer',
                                                                left: `${pastColumnCount * cellWidth }px`,
                                                                width: `${remainingColumnCount * cellWidth -2}px`,
                                                            }}
                                                        />
                                                        )}
                                                        </td>
                                                        );
                                                    }

                                                    // 위에서 병합된 셀에 포함되므로 따로 출력하지 않음
                                                    if (
                                                        showGanttBar &&
                                                        index > ganttStartIndex &&
                                                        index < ganttStartIndex + ganttColumnCount
                                                    ) {
                                                        return null;
                                                    }

                                                    // 간트 기간 밖의 일반 날짜 셀
                                                    return (
                                                        <td
                                                        key={column.key}
                                                        style={{
                                                            width: `${cellWidth}px`,
                                                            background: isTodayColumn ? '#FFF3CD' : dateStyle.background,
                                                        }}
                                                        />
                                                    );
                                                })}
                                            </StyledRow>
                                        );
                                    })}
                                </tbody>
                            </StyledTable>
                        </div>
                    </TableWrapper>
                    {/* 날짜 영역 전용 스크롤바 */}
                    <DateScrollbar
                        ref={dateScrollbarRef}
                        onScroll={handleScroll}
                        role="region"
                        aria-label="날짜 영역 가로 스크롤"
                        tabIndex={0}
                        style={{
                            marginLeft: fixedWidth,
                        }}
                    >
                        <div style={{ width: dateWidth, minWidth: minWidth, height: 1 }} />
                    </DateScrollbar>
                </TableFrame>
            </Card>
        </Container>

        <Modal
            isOpen={isFormModalOpen}
            onClose={() => setIsFormModalOpen(false)}
            title={editingWbs ? "WBS 수정" : "WBS 등록"}
            size="xl"
            >
            <WbsUploadForm
                key={editingWbs?.id ?? 'create'}
                projectId={projectId}
                initialData={editingWbs ?? undefined}
                isEdit={Boolean(editingWbs)}
                onSuccess={() => {
                    setIsFormModalOpen(false);
                    setEditingWbs(null);
                }}
                onCancel={() => {
                    setIsFormModalOpen(false);
                    setEditingWbs(null);
                }}
            />
        </Modal>
        <Modal
            isOpen={isTaskFormModalOpen}
            onClose={() => setIsTaskFormModalOpen(false)}
            title={editingTask ? "태스크 수정" : "새 태스크 등록"}
            size="xl"
            >
            <TaskCreateForm
                key={editingTask?.id ?? 'create'}
                projectId={projectId}
                projectName={projectName}
                wbsOptions={selectableWbsOptions}
                projectStartDate={projectStartDate}
                projectDueDate={projectDueDate}
                mode={editingTask ? 'edit' : 'create'}
                initialData={editingTask ?? undefined}
                onSuccess={() => {
                    setIsTaskFormModalOpen(false);
                    setEditingTask(null);
                    queryClient.invalidateQueries({queryKey: ['tasks', projectId],});
                }}
                onCancel={() => {
                    setIsTaskFormModalOpen(false);
                    setEditingTask(null);
                }}
            />
        </Modal>

        {/* 태스크 상세 Modal */}
        <Modal
            isOpen={detailTask !== null}
            onClose={() => setDetailTask(null)}
            title="태스크 상세"
            size="lg"
        >
            {detailTask && (
                <TaskDetail
                    task={detailTask}
                    wbsName={
                        selectableWbsOptions.find((option) => option.value === detailTask.wbs_code,)?.label
                    }
                    onClose={() => setDetailTask(null)}
                    onEdit={() => {openEditTaskModal(detailTask); setDetailTask(null);}}
                    onDelete={async () => {
                        const deleted = await handleDelete(detailTask);
                        if (deleted) {setDetailTask(null);}
                    }}
                    onArchive={async () => {
                        const archived = await handleArchive(detailTask);
                        if (archived) {setDetailTask(null);}
                    }}
                    onRestore={async () => {
                        const restored = await handleRestore(detailTask);
                        if (restored) {setDetailTask(null);}
                    }}
                />
            )}
        </Modal>
        </>
    )
};

export default WbsManagementPage;